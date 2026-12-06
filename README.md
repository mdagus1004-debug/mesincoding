# Server JetBrains - 2GB

Server 1 orang untuk Uppcoder.

## Cara Jalan di Uppcoder
1. Stacks > Create > From a repository
2. Paste link repo ini
3. Deploy
4. Ubah Private -> Public

## Cara Cek
- GET /status -> harus muncul OK
- POST /api/analyze dengan body { "code": "const a = 1;" }

## RAM
Max 1800 MB, sisa 200 MB untuk database + sistem.
