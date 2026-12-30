//! Standalone NPC errands; never gate maps, cultivation or other player choices.
use super::{Player, carry, npc::NpcSimulation};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum QuestStatus {
    Available,
    Accepted,
    Completed,
}

pub type QuestProgress = BTreeMap<String, QuestStatus>;

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum Material {
    Herb,
    Ore,
}

impl Material {
    pub(super) fn key(self) -> &'static str {
        match self {
            Self::Herb => "herb",
            Self::Ore => "ore",
        }
    }
}

#[derive(Debug, Deserialize)]
pub(super) struct QuestDefinition {
    pub id: String,
    pub npc_id: String,
    pub title: String,
    pub description: String,
    pub required_item: Material,
    pub required_count: u32,
    pub reward_stones: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct NpcQuestView {
    pub id: String,
    pub npc_id: String,
    pub npc_name: String,
    pub world_id: String,
    pub title: String,
    pub description: String,
    pub status: QuestStatus,
    pub required_item: &'static str,
    pub required_count: u32,
    pub inventory_count: u32,
    pub reward_stones: u32,
    pub can_accept: bool,
    pub can_turn_in: bool,
}

#[derive(Debug)]
pub(super) struct QuestBook {
    definitions: Vec<QuestDefinition>,
    progress: QuestProgress,
}

pub(super) fn turn_in_candidate(player:&Player,item:&str,count:u32,reward:u32)->Result<Player,String>{
    let mut next=player.clone();
    next.remove_stack(item,count)?;
    if reward>0{next.add_stack("spirit_stone",reward)?;}
    carry::validate(player,&next,carry::Admission::Transform)?;
    Ok(next)
}
impl QuestBook {
    pub(super) fn load(npcs: &NpcSimulation, mut progress: QuestProgress) -> Self {
        let definitions: Vec<QuestDefinition> =
            serde_json::from_str(include_str!("../content/npc_quests.json"))
                .expect("valid NPC quest content");
        let mut ids = BTreeSet::new();
        for definition in &definitions {
            assert!(
                !definition.id.is_empty()
                    && ids.insert(definition.id.as_str())
                    && definition.required_count > 0
                    && definition.reward_stones > 0,
                "invalid NPC quest {}",
                definition.id
            );
            assert!(
                npcs.identity(&definition.npc_id).is_some(),
                "unregistered NPC {} for quest {}",
                definition.npc_id,
                definition.id
            );
        }
        progress
            .retain(|id, status| ids.contains(id.as_str()) && *status != QuestStatus::Available);
        Self {
            definitions,
            progress,
        }
    }

    pub(super) fn definition(&self, id: &str) -> Option<&QuestDefinition> {
        self.definitions.iter().find(|quest| quest.id == id)
    }

    pub(super) fn status(&self, id: &str) -> QuestStatus {
        self.progress
            .get(id)
            .copied()
            .unwrap_or(QuestStatus::Available)
    }

    pub(super) fn mark(&mut self, id: &str, status: QuestStatus) {
        self.progress.insert(id.to_owned(), status);
    }

    pub(super) fn save(&self) -> QuestProgress {
        self.progress.clone()
    }

    pub(super) fn snapshot(
        &self,
        npcs: &NpcSimulation,
        world: &str,
        player: &Player,
    ) -> Vec<NpcQuestView> {
        self.definitions
            .iter()
            .map(|quest| {
                let (npc_name, home_world) = npcs.identity(&quest.npc_id).expect("registered NPC");
                let near = player.alive
                    && npcs
                        .require_near(world, [player.x, player.y], &quest.npc_id)
                        .is_ok();
                let status = self.status(&quest.id);
                let required_item = quest.required_item.key();
                let inventory_count = player.inventory.get(required_item).copied().unwrap_or(0);
                NpcQuestView {
                    id: quest.id.clone(),
                    npc_id: quest.npc_id.clone(),
                    npc_name: npc_name.into(),
                    world_id: home_world.into(),
                    title: quest.title.clone(),
                    description: quest.description.clone(),
                    status,
                    required_item,
                    required_count: quest.required_count,
                    inventory_count,
                    reward_stones: quest.reward_stones,
                    can_accept: near && status == QuestStatus::Available,
                    can_turn_in: near
                        && status == QuestStatus::Accepted
                        && inventory_count >= quest.required_count
                        && turn_in_candidate(player,required_item,quest.required_count,quest.reward_stones).is_ok(),
                }
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::super::{Command, FIELD_ID, Game, World};
    use super::*;

    #[test]
    fn quest_commands_use_giver_identity_range_and_reward_is_atomic() {
        let id = "moc_nhi_thanh_linh_thao";
        let mut game = Game::new(World::load(), None);
        let accept = || Command::AcceptQuest {
            quest_id: id.into(),
        };
        let turn_in = || Command::TurnInQuest {
            quest_id: id.into(),
        };
        let npc = game
            .snapshot()
            .npcs
            .into_iter()
            .find(|n| n.id == "town_moc_nhi")
            .unwrap();
        game.player.x = npc.x - 34.05;
        game.player.y = npc.y;
        assert!(game.command(accept()).is_err());
        game.player.x = npc.x - 33.95;
        assert!(game.command(turn_in()).is_err(), "not accepted");
        game.command(accept()).unwrap();
        assert!(game.command(accept()).is_err());
        game.player.inventory.insert("herb".to_owned(), 1);
        let initial_stones = game.player.spirit_stones;
        assert!(game.command(turn_in()).is_err());
        assert_eq!(game.player.inventory["herb"], 1);
        assert_eq!(game.player.spirit_stones, initial_stones);
        game.player.inventory.insert("herb".to_owned(), 2);
        game.player.spirit_stones = u32::MAX;
        assert!(
            game.command(turn_in()).is_err(),
            "overflow must not consume resources"
        );
        assert_eq!(game.player.inventory["herb"], 2);
        // Physical-cell boundary: the reward would open a second money cell
        // while one herb remains. Full bag rejects the actual command and DTO.
        game.player.spirit_stones=98;
        game.player.inventory.insert("herb".into(),3);
        game.player.add_stack("mount_horse",7).unwrap();
        assert_eq!(game.storage_view().used_slots,10);
        let before=serde_json::to_value(&game.player).unwrap();
        assert!(!game.snapshot().npc_quests[0].can_turn_in);
        assert!(game.command(turn_in()).unwrap_err().contains("Hết ô"));
        assert_eq!(serde_json::to_value(&game.player).unwrap(),before);
        assert_eq!(game.snapshot().npc_quests[0].status,QuestStatus::Accepted);
        game.player.inventory.remove("mount_horse");
        game.player.inventory.insert("herb".into(),2);
        game.player.spirit_stones = initial_stones;
        game.player.alive = false;
        assert!(game.command(turn_in()).is_err());
        game.player.alive = true;

        let saved = serde_json::to_vec(&game.save_data()).unwrap();
        let mut game = Game::new(World::load(), Some(serde_json::from_slice(&saved).unwrap()));
        game.player.x = npc.x;
        game.player.y = npc.y;
        game.command(turn_in()).unwrap();
        assert!(game.command(turn_in()).is_err());
        assert_eq!(game.player.inventory["herb"], 0);
        assert_eq!(game.player.spirit_stones, initial_stones + 8);
        assert_eq!(game.snapshot().npc_quests[0].status, QuestStatus::Completed);

        let mut save = game.save_data();
        save.world_id = FIELD_ID.into();
        let mut field = Game::new(World::load(), Some(save));
        assert_eq!(
            field.snapshot().npc_quests[0].status,
            QuestStatus::Completed
        );
        assert!(
            field
                .command(Command::AcceptQuest {
                    quest_id: "chau_son_linh_thiet".into()
                })
                .is_err()
        );
        assert!(
            field
                .snapshot()
                .npc_quests
                .iter()
                .all(|quest| !quest.can_accept && !quest.can_turn_in)
        );
    }
}
