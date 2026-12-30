"""Planning/reference arithmetic, NOT a game engine or runtime test.
Future Rust implementation must match these golden vectors on the live clock.
"""
import json,math
from pathlib import Path
D=json.loads((Path(__file__).with_name('climate-contract.json')).read_text())
MASK=(1<<64)-1

def fnv1a64(data):
    h=0xcbf29ce484222325
    for b in data:
        h=((h ^ b)*0x100000001b3)&MASK
    return h

def splitmix64(x):
    z=(x+0x9e3779b97f4a7c15)&MASK
    z=((z^(z>>30))*0xbf58476d1ce4e5b9)&MASK
    z=((z^(z>>27))*0x94d049bb133111eb)&MASK
    return (z^(z>>31))&MASK

def minute_from_elapsed(elapsed):
    if not math.isfinite(elapsed):elapsed=0
    # Actual npc load clamp and start hour; f64 authoritative, no snapshot f32.
    elapsed=max(0,min(elapsed,10*24*365000))
    return math.floor((6+elapsed/10)*60)

def season(minute):
    day0=minute//1440
    return D['clock']['season_order'][(day0//30)%4]

def interval_state(cell_id, profile, interval):
    assert interval>=0
    key=f"{D['contract_id']}|{D['clock']['world_seed_hex']}|{cell_id}|{interval}"
    roll=splitmix64(fnv1a64(key.encode('ascii')))%100
    weights=D['profiles'][profile]['season_weights'][season(interval*360)]
    n=0
    for state in D['weather_ids']:
        n+=weights[state]
        if roll<n:return state
    raise AssertionError('invalid profile weights')

def snapshot(zone_id,elapsed):
    assignment=D['zone_assignment_candidates'][zone_id]
    cell=assignment['climate_cell_id'];profile=D['climate_cells'][cell]['profile_id']
    m=minute_from_elapsed(elapsed);i=m//360
    current=interval_state(cell,profile,i)
    previous=interval_state(cell,profile,max(0,i-1))
    # Numerator and denominator serialized as integers for exact save parity.
    return {'climate_cell_id':cell,'profile_id':profile,'absolute_game_minute':m,'season_id':season(m),
            'interval_id':i,'weather_id':current,'previous_weather_id':previous,
            'transition_numerator':min(m%360,30),'transition_denominator':30,
            'sheltered':assignment['sheltered']}
