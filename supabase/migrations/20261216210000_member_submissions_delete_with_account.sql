-- Üye hesabı silindiğinde hesaba bağlı okur katkıları da silinir.
-- Üye fotoğraf kayıtları ve profiller mevcut auth.users CASCADE ilişkileriyle temizlenir.
alter table public.reader_submissions
  drop constraint reader_submissions_user_id_fkey;
alter table public.reader_submissions
  add constraint reader_submissions_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;
