# Changelog

## [0.9.3](https://github.com/technicalpickles/sb/compare/v0.9.2...v0.9.3) (2027-01-01)


### Bug Fixes

* report scaffolded correctly and fix the README's package name ([#63](https://github.com/technicalpickles/sb/issues/63)) ([d4633d1](https://github.com/technicalpickles/sb/commit/d4633d1d15ec57e15dc4be5f570eace72678130f))

## [0.9.2](https://github.com/technicalpickles/sb/compare/v0.9.1...v0.9.2) (2026-12-30)


### Bug Fixes

* **note:** create the inbox folder when note create needs it ([#60](https://github.com/technicalpickles/sb/issues/60)) ([2e46aae](https://github.com/technicalpickles/sb/commit/2e46aaec57f265553841a494569d9c1afe5e2bdf))
* show a one-line error for a bad --date ([#58](https://github.com/technicalpickles/sb/issues/58)) ([15bb87b](https://github.com/technicalpickles/sb/commit/15bb87bb5e1fab9be58c79ccf8e71a529f89158a))

## [0.9.1](https://github.com/technicalpickles/sb/compare/v0.9.0...v0.9.1) (2026-12-27)


### Bug Fixes

* allow ".." inside a note filename ([#51](https://github.com/technicalpickles/sb/issues/51)) ([6cc6115](https://github.com/technicalpickles/sb/commit/6cc6115bbc8f3ea93c65cea40591b11381ff8779))

## [0.9.0](https://github.com/technicalpickles/sb/compare/v0.8.0...v0.9.0) (2026-12-16)


### Features

* add SB_CONFIG_PATH to override the config file location ([#40](https://github.com/technicalpickles/sb/issues/40)) ([bd23947](https://github.com/technicalpickles/sb/commit/bd23947b944fc08410a0c85038eec96b35dad515))
* **daily:** add --date to daily path ([#41](https://github.com/technicalpickles/sb/issues/41)) ([0977507](https://github.com/technicalpickles/sb/commit/09775070cd8c85a29d42df8a9443b1de25f983b4))

## [0.8.0](https://github.com/technicalpickles/sb/compare/v0.7.0...v0.8.0) (2026-11-09)


### Features

* **note:** move notes and their attachments between vaults ([#36](https://github.com/technicalpickles/sb/issues/36)) ([f40508b](https://github.com/technicalpickles/sb/commit/f40508bc38b489495643ea2a2022a83291d17c15))

## [0.7.0](https://github.com/technicalpickles/sb/compare/v0.6.0...v0.7.0) (2026-10-13)


### Features

* **hooks:** ask for a one-line status reply from the devlog Stop nudge ([#34](https://github.com/technicalpickles/sb/issues/34)) ([d39984e](https://github.com/technicalpickles/sb/commit/d39984ee0e7aaea042427d2e36ddd6bb24acec75))

## [0.6.0](https://github.com/technicalpickles/sb/compare/v0.5.1...v0.6.0) (2026-10-06)


### Features

* **hooks:** add --message to devlog-nudge immediate ([#32](https://github.com/technicalpickles/sb/issues/32)) ([ba79721](https://github.com/technicalpickles/sb/commit/ba79721a887ca928365e1518413de5bc34f7e72c))

## [0.5.1](https://github.com/technicalpickles/sb/compare/v0.5.0...v0.5.1) (2026-09-10)


### Bug Fixes

* **daily:** stop eating the blank line before the next heading ([#30](https://github.com/technicalpickles/sb/issues/30)) ([70b1a41](https://github.com/technicalpickles/sb/commit/70b1a411c1302d3db86867b8e6d5e90628d804d7))

## [0.5.0](https://github.com/technicalpickles/sb/compare/v0.4.2...v0.5.0) (2026-08-31)


### Features

* add sb hooks devlog-nudge command for external nudge hooks ([#28](https://github.com/technicalpickles/sb/issues/28)) ([08193a3](https://github.com/technicalpickles/sb/commit/08193a3a7a14b93820b4f1dc99850769904edbf5))

## [0.4.2](https://github.com/technicalpickles/sb/compare/v0.4.1...v0.4.2) (2026-08-28)


### Bug Fixes

* **daily:** create the daily note when missing instead of throwing ENOENT ([#27](https://github.com/technicalpickles/sb/issues/27)) ([830689f](https://github.com/technicalpickles/sb/commit/830689fdd933d4fdea89a827a98c3260339a3903))
* **daily:** match section headings without requiring the literal ## prefix ([#25](https://github.com/technicalpickles/sb/issues/25)) ([b5579e5](https://github.com/technicalpickles/sb/commit/b5579e5adaf925fd82c9e39748bf85f53e9c8f96))

## [0.4.1](https://github.com/technicalpickles/sb/compare/v0.4.0...v0.4.1) (2026-08-17)


### Bug Fixes

* require CI and PR title checks on main ([#23](https://github.com/technicalpickles/sb/issues/23)) ([06f6b0a](https://github.com/technicalpickles/sb/commit/06f6b0a24383c44517c26bdc938a2119477550b2))

## [0.4.0](https://github.com/technicalpickles/sb/compare/v0.3.1...v0.4.0) (2026-07-01)


### Features

* add note list subcommand with --type filter ([9c1b3ee](https://github.com/technicalpickles/sb/commit/9c1b3ee14656299313eca8f7ce2861565a6862bc))
* add note list subcommand with --type filter ([6a1df96](https://github.com/technicalpickles/sb/commit/6a1df9648e260f878fff37e7890d60538759cb5b))
* add sb mcp read-only Streamable HTTP server (MCP Phase 1) ([1b143d7](https://github.com/technicalpickles/sb/commit/1b143d7fc92afa655b473212d3f28e0b744d27bd))


### Bug Fixes

* resolve errors module path and handle bind failures in mcp server ([5515578](https://github.com/technicalpickles/sb/commit/551557860ae140ef909daca3b4a644cf752d255e))

## [0.3.1](https://github.com/technicalpickles/sb/compare/v0.3.0...v0.3.1) (2026-06-15)


### Bug Fixes

* read --version from package.json ([a062c3c](https://github.com/technicalpickles/sb/commit/a062c3cf496103e163907544e0e37b8371e71074))
* read --version from package.json ([aadb9be](https://github.com/technicalpickles/sb/commit/aadb9beecad2708c3b8bdba9303b1ebf838133e1))

## [0.3.0](https://github.com/technicalpickles/sb/compare/v0.2.0...v0.3.0) (2026-06-15)


### Features

* detect Johnny Decimal folders in vault structure ([#1](https://github.com/technicalpickles/sb/issues/1)) ([34f9537](https://github.com/technicalpickles/sb/commit/34f95370a6a5ff102a24cbd958200e7b4e32d532))


### Bug Fixes

* **cli:** friendly error when config missing instead of stacktrace ([b08bb08](https://github.com/technicalpickles/sb/commit/b08bb08bcd94ad69d6de2d3f5115479109620e84))
* **cli:** friendly error when config missing instead of stacktrace ([1f498e9](https://github.com/technicalpickles/sb/commit/1f498e9f13c6f8cab61b2872f9c7c8bd7634fe5f))
* **note:** error when --content is passed but empty ([80634d7](https://github.com/technicalpickles/sb/commit/80634d73bab28f323c538b29c4fcd909da4da029))
* **note:** error when --content is passed but empty ([fd2d679](https://github.com/technicalpickles/sb/commit/fd2d6797dd95575846f6a8db41e2c2dd68ac9e9f))
