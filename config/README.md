# Service Account Keys

Place your Firebase service account key files here:

- `serviceAccountKey-staging.json` - For Talenta Staging project
- `serviceAccountKey-prod.json` - For Talenta Production project

## How to get service account keys:

1. Go to Firebase Console > Project Settings > Service Accounts
2. Click "Generate new private key"
3. Save the JSON file with the appropriate name in this directory
4. Make sure the file is added to .gitignore for security

## Alternative: Use Application Default Credentials

If you prefer not to use service account keys, you can use Application Default Credentials:

1. Install Google Cloud CLI: https://cloud.google.com/sdk/docs/install
2. Run: `gcloud auth application-default login`
3. Remove or leave empty the `serviceAccountPath` in projects.json

The tool will automatically use your authenticated Google Cloud credentials.