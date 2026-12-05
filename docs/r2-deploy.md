# Cloudflare R2 for order files

The apps use MinIO's JavaScript client against an S3-compatible API. These settings keep local
Docker Compose on MinIO and point deployed services at Cloudflare R2.

## 1. Create the bucket and tokens

In Cloudflare, open **R2 Object Storage** and create a private bucket named `order-files`.
Create an API token restricted to that bucket with **Object Read & Write** permission. The
orders API writes uploads and removes an object if saving the corresponding database row fails.
This repo deploys `orders_api`, `storefront`, and `staff_console` as Vercel Services in one
project; Vercel shares project environment variables with all of them. For this setup, use one
bucket-scoped token for all three services. That means all three runtimes receive credentials
with read/write access to `order-files`. To isolate the write credential, the apps would need to
be split into separate Vercel projects or the file download flow would need to be redesigned.

Record the S3 endpoint shown in the R2 dashboard. It has this form:

```
<account-id>.r2.cloudflarestorage.com
```

Do not use a custom public bucket domain for `MINIO_ENDPOINT`: presigned URLs must use the R2
S3 API endpoint. Keep the bucket private; the applications authorize file access before issuing
15-minute presigned download URLs.

## 2. Set the Vercel service environment

Set these server-side project environment variables once for each Vercel environment you
deploy (Production, Preview, or Development). They are shared with `orders_api`, `storefront`,
and `staff_console`:

```
MINIO_ENDPOINT=<account-id>.r2.cloudflarestorage.com
MINIO_PORT=443
MINIO_USE_SSL=true
MINIO_REGION=auto
MINIO_BUCKET=order-files
MINIO_ACCESS_KEY=<R2 access key ID>
MINIO_SECRET_KEY=<R2 secret access key>
```

Leave `MINIO_PUBLIC_ENDPOINT`, `MINIO_PUBLIC_PORT`, and `MINIO_PUBLIC_USE_SSL` unset: R2's S3
endpoint is already the correct host for the presigned URL.

Never use `NEXT_PUBLIC_*` for storage credentials. They must stay server-side.

## 3. Redeploy and verify

Redeploy the three services after saving the variables. The orders API checks the bucket at
startup; because the bucket was created in the dashboard, it should not need permission to
create it. Confirm the startup log no longer says `MinIO bucket check failed`, upload a small
file, and open its download link. Then retry the failed upload on any order whose order
submission succeeded while storage was unavailable.

Local development can keep using the existing `MINIO_*` defaults in `docker-compose.yml`.
