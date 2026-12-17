# Design Inventory

## 1. Pages and Route Mapping

| Design page | Design asset | SPEC route | Mapping status |
| --- | --- | --- | --- |
| `browse_operators` | `docs/pages/browse_operators/code.html` | `/` | Mapped |
| `sign_in_register` | `docs/pages/sign_in_register/code.html` | `/login`, `/register` | Mapped |
| `operator_home_my_reservation` | `docs/pages/operator_home_my_reservation/code.html` | `/o/:slug` | Mapped; also displays my-reservation summary |
| `parking_map` | `docs/pages/parking_map/code.html` | `/o/:slug/lots/:lotId` | Mapped |
| `operator_console` | `docs/pages/operator_console/code.html` | `/console/new`, `/o/:slug/console` | Partially mapped; combines create/operator and console data |
| `main_dashboard` | `docs/pages/main_dashboard/code.html` | `/o/:slug/console` | Subscreen of operator console; no dedicated route of its own |
| `garage_details_editor` | `docs/pages/garage_details_editor/code.html` | `/o/:slug/console` | Subscreen of operator console; no dedicated route of its own |
| `garage_location_picker` | `docs/pages/garage_location_picker/code.html` | `/o/:slug/console` | Subscreen of lot/location editing; no dedicated route of its own |
| `garage_layout_builder` | `docs/pages/garage_layout_builder/code.html` | `/o/:slug/console` | Subscreen of lot layout editing; no dedicated route of its own |
| `pricing_overstay_settings` | `docs/pages/pricing_overstay_settings/code.html` | `/o/:slug/console` | Subscreen of settings; no dedicated route of its own |
| `reports_analytics_notifications` | `docs/pages/reports_analytics_notifications/code.html` | `/o/:slug/console` | Subscreen of console; no dedicated route of its own |
| `vehicles_sessions_billing` | `docs/pages/vehicles_sessions_billing/code.html` | `/o/:slug/console` | Subscreen of operations; no dedicated route of its own |
| `platform_admin` | `docs/pages/platform_admin/code.html` | No specified route | No route in SPEC section 13 |

### Pages without a direct SPEC route

- `garage_details_editor`
- `garage_location_picker`
- `garage_layout_builder`
- `pricing_overstay_settings`
- `reports_analytics_notifications`
- `vehicles_sessions_billing`
- `platform_admin`

### SPEC routes without a dedicated design page

- `/o/:slug/me` - reservation data appears in `operator_home_my_reservation` and `parking_map`, but there is no dedicated release page.
- `/console/new` - represented by a create section in `operator_console` and a CTA in `browse_operators`, but not as a dedicated design route.
- `/o/:slug/console` - has several design subscreens, but not one route/page-per-subscreen mapping.
- `/login` and `/register` are combined in one `sign_in_register` design page.

## 2. Design Tokens

### Colors

| Token | Value | Use |
| --- | --- | --- |
| `--light-primary` / primary | `#2563EB` | Primary actions, links, active navigation, brand default |
| `--light-on-primary` | `#FFFFFF` | Text/icons on primary |
| `--light-primary-container` | `#DBEAFE` | Language chips, primary tint, yours tint |
| `--light-on-primary-container` | `#1E40AF` | Text on primary tint |
| `--light-available` | `#15803D` | Available/occupied-state positive color |
| `--light-on-available` | `#FFFFFF` | Text on available |
| `--light-available-container` | `#DCFCE7` | Available/status-success background |
| `--light-on-available-container` | `#166534` | Text on available background |
| `--light-error` | `#DC2626` | Errors, occupied, release/destructive |
| `--light-on-error` | `#FFFFFF` | Text on error |
| `--light-error-container` | `#FEE2E2` | Error/alert background |
| `--light-on-error-container` | `#991B1B` | Text on error background |
| `--light-background` | `#F8FAFC` | Page background |
| `--light-on-background` | `#0F172A` | Main text on page background |
| `--light-surface` | `#F8FAFC` | Surface |
| `--light-on-surface` | `#0F172A` | Main surface text |
| `--light-surface-container-lowest` | `#FFFFFF` | Cards, navbar, inputs |
| `--light-surface-container-low` | `#F1F5F9` | Tinted surface/filter bar |
| `--light-surface-container` | `#E2E8F0` | Hover/dividers/gray status |
| `--light-surface-container-high` | `#CBD5E1` | Stronger surface tint |
| `--light-on-surface-variant` | `#475569` | Secondary text |
| `--light-outline` | `#64748B` | Stronger outline |
| `--light-outline-variant` | `#E2E8F0` | Card/input borders |

Additional chart/reservation colors seen in the designs:

- Available: `#15803D` / `#DCFCE7`
- Occupied: `#DC2626` / `#FEE2E2`
- Yours/reserved: `#2563EB` / `#DBEAFE`
- Maintenance/disabled: `#CBD5E1` or `#94A3B8`

Operator branding uses the API `brandColor` value as `--brand`.

### Typography

- Font family: Inter, sans-serif.
- Headline large: 24px / 32px, weight 700, letter spacing `-0.02em`.
- Headline medium: 18px / 24px, weight 600, letter spacing `-0.01em`.
- Title medium: 15px / 22px, weight 600.
- Body large: 16px / 24px, weight 400.
- Body medium: 14px / 20px, weight 400.
- Body small: 13px / 18px, weight 400.
- Label large: 14px / 20px, weight 600.
- Label medium: 12px / 16px, weight 600, letter spacing `0.01em`.
- Label small: 12px / 16px, weight 600, letter spacing `0.02em`.
- SVG/chart labels: 11px in the designs.

### Radius, Spacing and Shadows

- Radius: 6px (`sm`), 8px (`DEFAULT`), 12px (`md`), 16px (`lg`), pill `9999px`.
- Spacing: 4px `gutter-xs`, 8px `gutter-sm`, 16px `gutter-md`, 24px `gutter-lg`, 32px `gutter-xl`, 24px `section`, 24px `page-margin`.
- Typical page/header height: 64px navbar.
- Typical page canvas width: `1440px` maximum.
- Cards and elevated surfaces use `shadow-sm`.
- Input, card and button focus states use 150ms ease-out transitions; surface entry uses 200ms.

### Icon Set

Material Symbols Outlined, locally packaged:

`add`, `add_business`, `admin_panel_settings`, `arrow_forward`, `call`, `center_focus_strong`, `delete`, `error`, `local_parking`, `location_on`, `lock`, `login`, `logout`, `map`, `receipt_long`, `remove`, `schedule`, `search`, `translate`.

The parking logo and status glyphs use filled/outlined Material Symbols as appropriate.

## 3. Shared Components

| Component | Repeated use | Design variants |
| --- | --- | --- |
| Navbar/header | Almost every authenticated page | Desktop 64px header, logo/brand name, primary nav, language control, avatar/name, logout |
| Auth header | Sign in/register | Minimal brand header, language toggle |
| Primary/secondary buttons | Every page | Primary blue, secondary outlined, destructive outlined/red, icon-only, full-width |
| Cards | KPI, lot, operator, settings, reservation, analytics | Outlined, elevated/outlined, action cards |
| Badges/chips | Status, governorate filters, slot states | Pill; active/success, error, neutral, yours/primary |
| Inputs | Auth, settings, location, map, layout editor | Text, email, tel, password, select, search |
| Slot tile | Parking map/layout builder | Available, occupied, yours/reserved, disabled/maintenance |
| Toast | No dedicated visible toast in provided assets | No design state found |
| Empty state | Browse-operators governorate filter | Dashed/centered parking icon, text and secondary action |
| Error state | Sign-in error banner | Red error container with icon and message |
