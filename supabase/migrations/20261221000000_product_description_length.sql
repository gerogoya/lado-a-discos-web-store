alter table public.products
  drop constraint products_description_length_check,
  add constraint products_description_length_check check (char_length(description) <= 2000);
