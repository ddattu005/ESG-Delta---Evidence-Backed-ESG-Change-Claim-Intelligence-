# Publish ESG Delta v1 to GitHub

The EY resume already links the ESG Delta GitHub icon to this repository path:

`https://github.com/ddattu005/ESG-Delta---Evidence-Backed-ESG-Change-Claim-Intelligence-`

To make that resume link live, create/use that exact GitHub repository name, then from this project folder run:

```bash
git init
git branch -M main
git add .
git commit -m "Release ESG Delta v1: verified BRSR comparability prototype"
git remote add origin https://github.com/ddattu005/ESG-Delta---Evidence-Backed-ESG-Change-Claim-Intelligence-.git
git push -u origin main
```

If `origin` already exists:

```bash
git remote set-url origin https://github.com/ddattu005/ESG-Delta---Evidence-Backed-ESG-Change-Claim-Intelligence-.git
git push -u origin main
```

Before pushing, verify:

```bash
npm run eval
```

Expected release gate:

- 32 real observations
- 21/21 status alignment
- 21/21 exact event alignment
- MJ -> GJ normalization PASS
- Scope composition PASS
- 3/3 isolated edge tests PASS

Do not claim automatic multi-PDF extraction in v1. That is the v2 roadmap.
