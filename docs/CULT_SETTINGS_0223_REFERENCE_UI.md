# 0.22.3 – Tu luyện and Cài đặt reference styling

This refines the real 0.22.2 tab bodies to match the selected Thủy Mặc reference. It does not use the full reference screenshot as a flattened UI.

## Cultivation

- The separate generated mountain-contemplation artwork is intentionally decorative (empty alt, aria-hidden). It is not the live player renderer or a claim about the selected portrait, appearance, position, realm or meditation state.
- Realm, aptitude, root attributes, meditation badge and actual progress remain live text. The fixed existing technique name and actual root/cap values are unchanged. The authored stone/book icons make the root/technique entries visually scannable.
- The progressbar keeps the authoritative numeric ARIA values and existing responsive update. The prominent forest-green Vận công control and quiet full-width Đột phá control retain original IDs, commands and disabled reasons. No fake readiness or new costs.
- Every attribute displays one segment per real engine stat_cap (currently five), filled only when allocated in the actual state. Numeric score and original CAS +1 handler remain. Live derived values remain under the potential rows, not invented sample numbers.

## Settings

- Hành trình and Diện mạo are full icon navigation rows in the selected reference style. They use the existing authored scroll and the currently confirmed appearance's portrait. Both existing navigation IDs, nested routes and returns remain.
- Actual five settings show compact Bật/Tắt controls, muted green for enabled, with unchanged aria-pressed and durable browser preference behavior. The small visual switch face does not reduce its mobile touch hit rectangle.
- Browser fullscreen status, unsupported-state handling and real save remain unchanged; the latter is a full-width primary action. No new fake fields or mock data.
- Scoped tab-body CSS only; the fixed panel/rail, canvas, map, existing assets, actual engine and save key are unchanged.

## QA

Staged client TypeScript noEmit and browser test syntax checks pass. Existing verify-cultsettings0222-browser.mjs now checks decorative art load and actual filled segment parity before and after real allocation. Final integrated GUI QA should verify hero readability, 44px mobile targets including all plus/toggle/nav/save buttons, meditation→breakthrough→allocation, every switch and nested route, fullscreen/real save, and stable outer frame on all sizes.
