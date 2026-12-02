-- Dynamic GST snapshot columns on orders so historical invoices preserve their original GST rate.
alter table orders add column if not exists gst_rate numeric(5,2) not null default 0;
alter table orders add column if not exists gst_mode text not null default 'intra';
alter table orders add column if not exists cgst integer not null default 0;
alter table orders add column if not exists sgst integer not null default 0;
alter table orders add column if not exists igst integer not null default 0;
