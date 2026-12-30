# Changelog

## [0.18.3](https://github.com/ocavue/prosemirror-highlight/compare/v0.18.2...v0.18.3) (2026-12-30)


### Bug Fixes

* move ProseMirror packages to `dependencies` ([#186](https://github.com/ocavue/prosemirror-highlight/issues/186)) ([6d97d78](https://github.com/ocavue/prosemirror-highlight/commit/6d97d78122b121891074d7f5f21a7ec8462ce0a3))
* require `prosemirror-view` 1.44.4 ([6a370fa](https://github.com/ocavue/prosemirror-highlight/commit/6a370fab508d5e91cde28968d74696d7e8166227))

## [0.18.2](https://github.com/ocavue/prosemirror-highlight/compare/v0.18.1...v0.18.2) (2026-12-26)


### Bug Fixes

* parse a pending node again only when its promise resolves ([#182](https://github.com/ocavue/prosemirror-highlight/issues/182)) ([1de81d3](https://github.com/ocavue/prosemirror-highlight/commit/1de81d3b6704aef6a7bf3aebf3d93086fb099b7f))

## [0.18.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.18.0...v0.18.1) (2026-12-20)


### Bug Fixes

* add `@pierre/highlights` parser ([84e8217](https://github.com/ocavue/prosemirror-highlight/commit/84e821759c8ea69a7c26d1a809f269f4ce60edc6))

## [0.18.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.17.0...v0.18.0) (2026-12-14)


### Features

* parse only the changed ranges ([#169](https://github.com/ocavue/prosemirror-highlight/issues/169)) ([bbd9c81](https://github.com/ocavue/prosemirror-highlight/commit/bbd9c818f7799036c09fcef664c0a1406e49aecc))

## [0.17.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.16.0...v0.17.0) (2026-12-11)


### Features

* update decorations incrementally ([#164](https://github.com/ocavue/prosemirror-highlight/issues/164)) ([5ff1de1](https://github.com/ocavue/prosemirror-highlight/commit/5ff1de168f287d541992de07ad13476dfe349a00))

## [0.16.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.15.3...v0.16.0) (2026-08-10)


### Features

* require `sugar-high` v2 ([#145](https://github.com/ocavue/prosemirror-highlight/issues/145)) ([1ff416f](https://github.com/ocavue/prosemirror-highlight/commit/1ff416f8bbbcc3192ed458a178155e2bc713e878))

## [0.15.3](https://github.com/ocavue/prosemirror-highlight/compare/v0.15.2...v0.15.3) (2026-07-09)


### Bug Fixes

* allow inline nodes with inlineContent to be highlighted ([#137](https://github.com/ocavue/prosemirror-highlight/issues/137)) ([7ad9d16](https://github.com/ocavue/prosemirror-highlight/commit/7ad9d16e7af96e21768a85f127b04ea28058dc06))

## [0.15.2](https://github.com/ocavue/prosemirror-highlight/compare/v0.15.1...v0.15.2) (2026-06-13)


### Bug Fixes

* skip refresh after the editor view is destroyed ([#132](https://github.com/ocavue/prosemirror-highlight/issues/132)) ([dc9f499](https://github.com/ocavue/prosemirror-highlight/commit/dc9f4991d7c4429933f038785204f003fd652bac))

## [0.15.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.15.0...v0.15.1) (2026-03-24)


### Bug Fixes

* support shiki v4 and sugar-high v1 ([#122](https://github.com/ocavue/prosemirror-highlight/issues/122)) ([ab4bc0b](https://github.com/ocavue/prosemirror-highlight/commit/ab4bc0b2423992d178442013b702bf81c36ce515))

## [0.15.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.14.0...v0.15.0) (2026-02-13)


### Features

* add Lezer parser support ([#107](https://github.com/ocavue/prosemirror-highlight/issues/107)) ([43531e3](https://github.com/ocavue/prosemirror-highlight/commit/43531e3099935433853b19ddf9b60ba5a9bcf2a6))
* support line numbers ([#110](https://github.com/ocavue/prosemirror-highlight/issues/110)) ([13c860b](https://github.com/ocavue/prosemirror-highlight/commit/13c860ba79a1a1665170f6c05c45c28e2be638be))

## [0.14.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.13.1...v0.14.0) (2026-02-13)


### Features

* print error messages when the parser fails ([#105](https://github.com/ocavue/prosemirror-highlight/issues/105)) ([24a305c](https://github.com/ocavue/prosemirror-highlight/commit/24a305c8cf75e4e5812b88077b907b8cf40867a6))


### Bug Fixes

* update dependencies ([#94](https://github.com/ocavue/prosemirror-highlight/issues/94)) ([19c8692](https://github.com/ocavue/prosemirror-highlight/commit/19c86921f8a6b11a2d5992f4732ce2e7833c2927))

## [0.13.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.13.0...v0.13.1) (2026-02-13)


### Bug Fixes

* enable npm OIDC publishing ([#101](https://github.com/ocavue/prosemirror-highlight/issues/101)) ([4e6cd3d](https://github.com/ocavue/prosemirror-highlight/commit/4e6cd3d0c38b7c39be114e94f81901fc6a2ad331))

## [0.13.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.12.2...v0.13.0) (2025-03-14)


### Features

* support shiki v3 and shiki-codegen ([#80](https://github.com/ocavue/prosemirror-highlight/issues/80)) ([5690b56](https://github.com/ocavue/prosemirror-highlight/commit/5690b566ec7a2b7291ea6b03e7392d5de01f2d39))
* update refractor to v5 ([#88](https://github.com/ocavue/prosemirror-highlight/issues/88)) ([8b51bc2](https://github.com/ocavue/prosemirror-highlight/commit/8b51bc262ce1195b9f6ab016a8192acf51bd3839))

## [0.12.2](https://github.com/ocavue/prosemirror-highlight/compare/v0.12.1...v0.12.2) (2025-02-06)


### Bug Fixes

* support sugar-high v9 ([#75](https://github.com/ocavue/prosemirror-highlight/issues/75)) ([69c8e86](https://github.com/ocavue/prosemirror-highlight/commit/69c8e86245b59ff6ea8e496982d646a6b4eb4daf))

## [0.12.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.12.0...v0.12.1) (2025-02-02)


### Bug Fixes

* correct css variable names ([#72](https://github.com/ocavue/prosemirror-highlight/issues/72)) ([eaf73fd](https://github.com/ocavue/prosemirror-highlight/commit/eaf73fdfd3470759b78c762488dd36811c8e37dc))

## [0.12.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.11.1...v0.12.0) (2025-02-02)


### Features

* support shiki background color ([#70](https://github.com/ocavue/prosemirror-highlight/issues/70)) ([be0e879](https://github.com/ocavue/prosemirror-highlight/commit/be0e8797e1af7859d83d90c06f5338817769435d))

## [0.11.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.11.0...v0.11.1) (2025-01-22)


### Bug Fixes

* support shiki v2 and sugar-high v0.8 ([#67](https://github.com/ocavue/prosemirror-highlight/issues/67)) ([b7fff1d](https://github.com/ocavue/prosemirror-highlight/commit/b7fff1d609173c37c439e1355e47c252054efe13))

## [0.11.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.10.0...v0.11.0) (2024-12-03)


### Features

* add `codeBlock` as one of the default node type names ([#61](https://github.com/ocavue/prosemirror-highlight/issues/61)) ([e96ec9e](https://github.com/ocavue/prosemirror-highlight/commit/e96ec9ea6b0ed0ca2ba373f3c9fb0cee2ac1badc))

## [0.10.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.9.0...v0.10.0) (2024-10-11)


### Features

* support shiki's object `token.htmlStyle` ([#55](https://github.com/ocavue/prosemirror-highlight/issues/55)) ([70fc971](https://github.com/ocavue/prosemirror-highlight/commit/70fc971754597c8fd03c9b72b8442d103404c201))

## [0.9.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.8.0...v0.9.0) (2024-09-04)


### Features

* support Shiki dual themes ([#50](https://github.com/ocavue/prosemirror-highlight/issues/50)) ([4f48c49](https://github.com/ocavue/prosemirror-highlight/commit/4f48c49f80f87336a07f0a03881f1b3a5b29d649))

## [0.8.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.7.0...v0.8.0) (2024-06-21)


### Features

* accept shiki theme option ([#40](https://github.com/ocavue/prosemirror-highlight/issues/40)) ([fbfbfc9](https://github.com/ocavue/prosemirror-highlight/commit/fbfbfc9df48ac1bc8bdca2831f468ad77d658619))

## [0.7.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.6.0...v0.7.0) (2024-06-21)


### ⚠ BREAKING CHANGES

* remove shikiji support ([#36](https://github.com/ocavue/prosemirror-highlight/issues/36))

### Miscellaneous Chores

* update shiki ([#38](https://github.com/ocavue/prosemirror-highlight/issues/38)) ([9df0d59](https://github.com/ocavue/prosemirror-highlight/commit/9df0d5934616cd82e3d26ea26ac7f77923fff347))


### Code Refactoring

* remove shikiji support ([#36](https://github.com/ocavue/prosemirror-highlight/issues/36)) ([383e0d3](https://github.com/ocavue/prosemirror-highlight/commit/383e0d3e8f182c1ae988e545f40c23c5969e5b6c))

## [0.6.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.5.0...v0.6.0) (2024-05-21)


### Features

* support sugar-high ([#29](https://github.com/ocavue/prosemirror-highlight/issues/29)) ([6d367fe](https://github.com/ocavue/prosemirror-highlight/commit/6d367fe350fdf0b9a0e342276a7caa8fcede9f61))

## [0.5.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.4.1...v0.5.0) (2024-02-07)


### Features

* update shiki to v1.0.0 ([#24](https://github.com/ocavue/prosemirror-highlight/issues/24)) ([3dab37a](https://github.com/ocavue/prosemirror-highlight/commit/3dab37a41feb1e07be639cd348f5606561de63fe))

## [0.4.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.4.0...v0.4.1) (2024-01-23)


### Bug Fixes

* support shikiji v0.10 ([#22](https://github.com/ocavue/prosemirror-highlight/issues/22)) ([ff5df2e](https://github.com/ocavue/prosemirror-highlight/commit/ff5df2e6b3033e2928e68ac3e822d908a62f801c))

## [0.4.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.3.3...v0.4.0) (2024-01-01)


### Features

* allow the parser to return a promise ([#16](https://github.com/ocavue/prosemirror-highlight/issues/16)) ([83751b3](https://github.com/ocavue/prosemirror-highlight/commit/83751b33c35db0ce78ea95299048ef389a9c9324))

## [0.3.3](https://github.com/ocavue/prosemirror-highlight/compare/v0.3.2...v0.3.3) (2023-12-16)


### Bug Fixes

* export type Parser ([#13](https://github.com/ocavue/prosemirror-highlight/issues/13)) ([350e37e](https://github.com/ocavue/prosemirror-highlight/commit/350e37eb0db49dcc1f75704553500823facdebf4))

## [0.3.2](https://github.com/ocavue/prosemirror-highlight/compare/v0.3.1...v0.3.2) (2023-12-14)


### Bug Fixes

* support shikiji v0.9.0 ([7b8f1ce](https://github.com/ocavue/prosemirror-highlight/commit/7b8f1ce1dca760e3657b6e7fc9eba4df172aed47))

## [0.3.1](https://github.com/ocavue/prosemirror-highlight/compare/v0.3.0...v0.3.1) (2023-12-12)


### Bug Fixes

* fix publish script ([3814c85](https://github.com/ocavue/prosemirror-highlight/commit/3814c8503f73de91a78e9577142b827e493f3b56))

## [0.3.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.2.0...v0.3.0) (2023-12-10)


### Features

* support refractor ([#4](https://github.com/ocavue/prosemirror-highlight/issues/4)) ([ffee694](https://github.com/ocavue/prosemirror-highlight/commit/ffee694e0113bfe14a6f1dc05d0cbc5fcf679b9d))

## [0.2.0](https://github.com/ocavue/prosemirror-highlight/compare/v0.1.0...v0.2.0) (2023-12-10)


### Features

* support shikiji ([#2](https://github.com/ocavue/prosemirror-highlight/issues/2)) ([028728c](https://github.com/ocavue/prosemirror-highlight/commit/028728c70835adcd18b36e6e43fe4e736d8b3fcd))

## 0.1.0 (2023-12-10)


### Features

* support lowlight ([5bab86d](https://github.com/ocavue/prosemirror-highlight/commit/5bab86d6589fb879e94f4419e7ac813fe44589b1))
* support shiki ([5adab02](https://github.com/ocavue/prosemirror-highlight/commit/5adab02178134a1e32d6860554e2913bacc615f8))


### Documentation

* update readme ([cedbc68](https://github.com/ocavue/prosemirror-highlight/commit/cedbc68e1e090a53693aecb21d9c3145cf9dbd73))
