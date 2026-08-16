# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]
### Added
- **README.md** to provide onboarding context, scripts overview, and environment configuration instructions.
- **CHANGELOG.md** to track features and bugs.
- **Linktree.md** for centralized project link tracking.
- \`sql/\` directory to neatly organize all SQL seeding and schema files.

### Changed
- Improved Electron build pipeline by isolating necessary configuration files.
- Cleaned up root directory by moving standalone JavaScript and bash scripts.
- Refactored \`StudentEmailPrompt.tsx\` email validation logic to check for dot characters, preventing regex format issues and improving user experience.
- Refined \`ResourceDetailOverlay.tsx\` to maintain layout stability during views.
- Updated \`package.json\` by purging unused packages like \`@google/genai\`.

### Fixed
- Fixed Electron builder bug by properly structuring the build directory and placing a valid `icon.png` in \`/build/\` so that the builder succeeds.
- Solved profile check overlay bugs on the initial loader component.
