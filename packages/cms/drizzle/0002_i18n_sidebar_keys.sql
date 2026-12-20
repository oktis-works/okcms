-- Add missing sidebar/navigation/settings i18n keys to the database catalog
-- (namespace 'cms', locale 'en'). These keys were referenced by the admin UI
-- but absent from locale_strings, causing t() to return the raw key ("chave
-- flatten") instead of translated text.
-- Source of truth is the database; no JSON files are read at runtime.
INSERT INTO "locale_strings" ("namespace", "key", "locale", "value", "checksum") VALUES
('cms', 'cms.nav.dashboard', 'en', 'Dashboard', '67b696468610b879ed7f224dbf6b0861f27e39d20454cb9d7af1ec52d3e5eeaa'),
('cms', 'cms.nav.media', 'en', 'Media', 'd357175cfe8978d39b0f86552dcd9404973493e2816101d9ff6c05ee248ef6bd'),
('cms', 'cms.nav.comments', 'en', 'Comments', '355f79f29d7d3c2df917ad07f7441e3ce4b0ac48892b778076dbdca401851712'),
('cms', 'cms.nav.users', 'en', 'Users', '6b0cc904d081a8c11cfdaec667f05132cbfa8a57f5040d27d5fc0f2fc50d0dc6'),
('cms', 'cms.nav.users.list', 'en', 'Users', '6b0cc904d081a8c11cfdaec667f05132cbfa8a57f5040d27d5fc0f2fc50d0dc6'),
('cms', 'cms.nav.users.roles', 'en', 'Roles', 'c25337055464f8d31fb1498bc94025cba5eae3b0e1cf07741f09f8b873d00103'),
('cms', 'cms.nav.menus', 'en', 'Menus', '93534e3e8a8dccfdd5aacfa441553783e6c5be860d7309c9c965b042a9ab1b77'),
('cms', 'cms.nav.fieldGroups', 'en', 'Field Groups', '88bca5135bd761819b933d9dc7b1b3fd7226496f03a9d381d1d8995d2ecaf6bd'),
('cms', 'cms.nav.taxonomyTypes', 'en', 'Taxonomy Types', '67986cc9bb0f9ca1d693393f6b5cb4b485ea5ecb08b1663a62bd4b49dfdf273a'),
('cms', 'cms.nav.scheduling', 'en', 'Scheduling', 'ed5c58303a981baad23206c9296d2afe737e9fcf2c8b579402b9184bf5dc8973'),
('cms', 'cms.nav.scheduling.list', 'en', 'Scheduling', 'ed5c58303a981baad23206c9296d2afe737e9fcf2c8b579402b9184bf5dc8973'),
('cms', 'cms.nav.settings', 'en', 'Settings', '74a883a037bc227f91891ab654a753d3a99f31ab06ae5b5d2b6e594a692b41f8'),
('cms', 'cms.nav.themes', 'en', 'Themes', '43ae3265b99f2f34e9079ca3e2241ca8729718d749b3eaa2a616628dc2d2f751'),
('cms', 'cms.nav.themes.list', 'en', 'Themes', '43ae3265b99f2f34e9079ca3e2241ca8729718d749b3eaa2a616628dc2d2f751'),
('cms', 'cms.nav.themes.configHistory', 'en', 'Theme Config History', '589309b2a1073c6c056928de283220305742e5dc3b9ad9c5f30da9f31acc3cc8'),
('cms', 'cms.nav.plugins', 'en', 'Plugins', '9514b7ff4860ead73491768e45cce0ce20e6e3473a7b272e496c43c875d80ac5'),
('cms', 'cms.nav.webhooks', 'en', 'Webhooks', '45808d75bf8911fa21637f9dd3f0dace1877748211976b5d61fcc5c15db594d0'),
('cms', 'cms.nav.apiKeys', 'en', 'API Keys', 'c08f17eb9e11a353282ea8baf010aea1b95785e1523e02c04c6a95388eb80c3c'),
('cms', 'cms.nav.auditLogs', 'en', 'Audit Logs', '5428d7fe5929f80270649fc5631085b2bc5d7ef1c230bf3949fe0aee1a6846b8'),
('cms', 'cms.nav.collaboration', 'en', 'Collaboration', '11a2b0f914523300e925a7f9172ddd404e2f700bb5099b1b3d5304e7cf000242'),
('cms', 'cms.settings.tabGeneral', 'en', 'General', 'c910d474dcd724bff83ddedeb06bf1eceaf9fb3af7c76bb282be057f36e6dffa'),
('cms', 'cms.settings.tabReading', 'en', 'Reading', '463816d07097e1a7cf27b86cf03082ee49f6ce2d87663cd27a24d7254a83e76a'),
('cms', 'cms.settings.tabWriting', 'en', 'Writing', 'a8bfae3eee941527f2568d7e1ae4d526cc1c764fd09ee1e62deb13e5f00c6078'),
('cms', 'cms.settings.tabMedia', 'en', 'Media', 'd357175cfe8978d39b0f86552dcd9404973493e2816101d9ff6c05ee248ef6bd'),
('cms', 'cms.settings.tabI18n', 'en', 'i18n', '5b59f3e44358493ab47a8eae55e88fb58a3c24c0295e83d27c17c939fa37bbcc'),
('cms', 'cms.settings.tabSeo', 'en', 'SEO', '6bc4718fbb156bc98fcbf1ed7a0d6abeb78a47343083c5e37155709422c5d3ee'),
('cms', 'cms.settings.tabSecurity', 'en', 'Security', '8f6fb4eb7f42c0e245e29e63f5b82cc3ba19852681d1ed9aed291f59cf75ec0e'),
('cms', 'cms.settings.history', 'en', 'Config History', '32e843e46acc3a10c60213470452401bb2043f261fda578d441d59cbb45e7820'),
('cms', 'cms.settings.emailTemplates', 'en', 'Email Templates', 'd83b17a9faf253c4930e15d498dcda164a5feb40ebdcbe14eb8a66d293e005db'),
('cms', 'cms.sidebar.allOf', 'en', 'All {name}', 'd2a71dcda1010f1da85bdfec24568066eba3f242802e824277fc2bf66c2f7b92'),
('cms', 'cms.sidebar.typeSettings', 'en', 'Type Settings', '7e4b7e902571c5ee91e717b1d433ecf082500bb6af7cc5cd98443f5f34eac1b5'),
('cms', 'cms.locale.pt-BR', 'en', 'Portuguese (Brazil)', 'da8757fee2d8fdc800a4319a39244b43836bc086f16580d18b078126baf75e79'),
('cms', 'cms.locale.en', 'en', 'English', 'ba118bf7fc9c1aedc1edb28a0aa86e0b43b681f222af6616e13c43be87815b06');
