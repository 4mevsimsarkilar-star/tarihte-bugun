-- Curated independent sources for historical event discovery.
-- These providers are candidate/search inputs; every event still requires a
-- date/title match and a direct article or archival source link.
insert into public.source_providers
  (domain, institution, provider_type, discovery_status, discovered_from)
values
  ('britannica.com','Encyclopaedia Britannica','library','seeded','curated_history_source_pool'),
  ('worldhistory.org','World History Encyclopedia','library','seeded','curated_history_source_pool'),
  ('history.com','History.com','news','seeded','curated_history_source_pool'),
  ('historyextra.com','BBC HistoryExtra','news','seeded','curated_history_source_pool'),
  ('smithsonianmag.com','Smithsonian Magazine','news','seeded','curated_history_source_pool'),
  ('nationalgeographic.com','National Geographic','news','seeded','curated_history_source_pool'),
  ('archaeology.org','Archaeology Magazine — Archaeological Institute of America','news','seeded','curated_history_source_pool'),
  ('arkeolojikhaber.com','Arkeolojik Haber','news','seeded','curated_history_source_pool'),
  ('arkeofili.com','Arkeofili','news','seeded','curated_history_source_pool'),
  ('turkisharchaeonews.net','Turkish Archaeological News','news','seeded','curated_history_source_pool'),
  ('dergipark.org.tr','DergiPark Akademik Dergi Platformu','library','seeded','curated_history_source_pool'),
  ('ktb.gov.tr','T.C. Kültür ve Turizm Bakanlığı','official','seeded','curated_history_source_pool'),
  ('kulturportali.gov.tr','Türkiye Kültür Portalı','official','seeded','curated_history_source_pool'),
  ('timeanddate.com','Time and Date','library','seeded','curated_history_source_pool')
on conflict (domain) do update set
  institution=excluded.institution,
  provider_type=excluded.provider_type,
  discovery_status='seeded',
  discovered_from=excluded.discovered_from;
