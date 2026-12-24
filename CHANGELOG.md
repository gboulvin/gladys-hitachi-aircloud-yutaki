# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-02

### Added

- First version of the Hitachi airCloud / Yutaki integration, created from the Gladys JavaScript template.
- airCloud cloud client (sign-in, token refresh, units over the STOMP notification socket, control commands) and one Gladys device per unit: power, mode, target temperature, fan speed, room temperature.
- Scene triggers `power_changed` and `mode_changed`, scene actions `set_power`, `set_temperature` and `refresh_units`, dashboard widget `units_overview`, `test_connection` action.
- Manifest and documentation in English, French, German and Spanish; cover image.

### Changed

- Gladys SDK checked: already at the latest version (0.16.1).
- Transport is cloud only.

### Removed

- The template's demo devices, weather driver, and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/releases/tag/v1.1.0
