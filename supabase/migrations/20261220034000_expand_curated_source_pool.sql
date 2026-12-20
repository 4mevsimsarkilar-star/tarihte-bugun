insert into public.source_providers
  (domain, institution, provider_type, discovery_status, discovered_from)
values
  ('nationalarchives.gov.uk', 'The National Archives (Birleşik Krallık)', 'archive', 'seeded', 'curated_seed'),
  ('naa.gov.au', 'National Archives of Australia', 'archive', 'seeded', 'curated_seed'),
  ('archives.govt.nz', 'Archives New Zealand', 'archive', 'seeded', 'curated_seed'),
  ('congress.gov', 'United States Congress — resmi yasama kayıtları', 'official', 'seeded', 'curated_seed'),
  ('govinfo.gov', 'U.S. Government Publishing Office — resmi belgeler', 'official', 'seeded', 'curated_seed'),
  ('reuters.com', 'Reuters', 'news', 'seeded', 'curated_seed'),
  ('apnews.com', 'Associated Press', 'news', 'seeded', 'curated_seed'),
  ('bbc.com', 'BBC News', 'news', 'seeded', 'curated_seed'),
  ('bbc.co.uk', 'BBC News UK', 'news', 'seeded', 'curated_seed'),
  ('dw.com', 'Deutsche Welle', 'news', 'seeded', 'curated_seed'),
  ('france24.com', 'France 24', 'news', 'seeded', 'curated_seed'),
  ('aljazeera.com', 'Al Jazeera', 'news', 'seeded', 'curated_seed'),
  ('theguardian.com', 'The Guardian', 'news', 'seeded', 'curated_seed'),
  ('nytimes.com', 'The New York Times', 'news', 'seeded', 'curated_seed'),
  ('hurriyet.com.tr', 'Hürriyet', 'news', 'seeded', 'curated_seed'),
  ('milliyet.com.tr', 'Milliyet', 'news', 'seeded', 'curated_seed'),
  ('trthaber.com', 'TRT Haber', 'news', 'seeded', 'curated_seed'),
  ('ntv.com.tr', 'NTV', 'news', 'seeded', 'curated_seed')
on conflict (domain) do update set
  institution = excluded.institution,
  provider_type = excluded.provider_type,
  discovery_status = 'seeded',
  discovered_from = 'curated_seed',
  last_seen_at = now();
