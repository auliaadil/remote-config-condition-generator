# Firebase Remote Config Condition Generator - Quick Start

## 🎯 What This Tool Does

This tool helps you automatically generate Firebase Remote Config conditions from CSV files containing company IDs. It's specifically designed for user segmentation based on company properties.

### Key Features:
- ✅ **Batch Processing**: Automatically groups company IDs (25 per condition by default)
- ✅ **Regex Generation**: Creates optimized regex patterns like `^911$|^4355$|^21$`
- ✅ **Safe Updates**: Adds new conditions without removing existing ones
- ✅ **Multi-Project Support**: Works with both staging and production environments
- ✅ **Preview Mode**: Always test with `--dry-run` before applying changes

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Test with Example Data
```bash
# Preview what would be generated (safe, no changes)
npm start -- preview --csv examples/companies.csv

# Test against Firebase (dry-run, safe)
npm start -- generate --csv examples/companies.csv --project talenta-production --dry-run
```

### 3. Generate Real Conditions
```bash
# ONLY run this when you're ready to make changes!
npm start -- generate --csv examples/companies.csv --project talenta-production --condition-name "My Company Batch"
```

## 🔍 Current Project Status

✅ **Working Features:**
- CSV reading and validation
- Company ID batching (25 per condition)
- Regex pattern generation
- Firebase CLI integration
- Dry-run validation
- Existing condition listing
- Interactive mode
- Backup creation
- Multi-color support

✅ **Successfully Tested:**
- Connected to **Talenta Production** project
- Found **449 existing conditions** (many using similar patterns)
- Validated CSV processing with 30 company IDs
- Confirmed regex generation: `^21$|^870$|^911$|^1001$|^1111$|^1234$...`
- Dry-run validation shows it would create 2 conditions from 30 IDs

## 📊 Example Output

When you run the tool, you'll see output like:
```
🚀 Firebase Remote Config Condition Generator
==================================================

📋 Configuration:
   CSV File: examples/companies.csv
   Project: Talenta Production (talenta-production)
   Condition Name: Test Company Batch
   Batch Size: 25
   Column: company_id
   Dry Run: Yes
   Backup: Yes

🔍 Preview:
   Total Company IDs: 30
   Total Batches: 2
   Average Batch Size: 15
   Last Batch Size: 5

📝 Sample Condition:
   Name: Test Company Batch 1
   Color: DEEP_PURPLE
   Expression: app.userProperty.company_id =~ /^21$|^870$|^911$|^1001$|^1111$/

✅ Validation successful!
   Conditions to add: 2
   Existing conditions: 449
   Total after: 451
```

## ⚠️ Important Safety Notes

1. **Always use `--dry-run` first** to preview changes
2. **Backup is enabled by default** - your original config is safe
3. **Check existing conditions** with `npm start -- list --project PROJECT_NAME`
4. **Use descriptive names** to identify your conditions later
5. **Test with small batches** before processing large CSV files

## 📈 Expected Results

The tool will create Firebase Remote Config conditions like:

**Condition Name:** Test Company Batch 1  
**Expression:** `app.userProperty.company_id =~ /^21$|^870$|^911$|^1001$|^1111$/`  
**Color:** DEEP_PURPLE  

This matches users whose `company_id` property equals exactly `21`, `870`, `911`, `1001`, or `1111`.

## 🎨 Available Commands

```bash
# List existing conditions
npm start -- list --project talenta-production --stats

# Preview CSV file and potential conditions
npm start -- preview --csv your-file.csv --batch-size 30

# Interactive mode (guided setup)
npm start -- generate --interactive

# Custom configuration
npm start -- generate \
  --csv companies.csv \
  --project talenta-staging \
  --condition-name "Disabled Companies" \
  --batch-size 20 \
  --colors "BLUE,GREEN,PURPLE" \
  --column company_code \
  --dry-run
```

## 💡 Tips for Success

1. **Start Small**: Test with a few company IDs first
2. **Use Descriptive Names**: Like "Kong Disabled Companies Batch 1"
3. **Check Patterns**: Look at existing conditions for naming conventions
4. **Monitor Usage**: Use Firebase Console to see condition match rates
5. **Document Changes**: Keep track of which batches contain which companies

## 🔧 Troubleshooting

- **CSV not found**: Use absolute paths or run from project directory
- **Column not found**: Check CSV headers, use `--column` parameter if needed
- **Authentication failed**: Run `firebase login` to re-authenticate
- **Project not found**: Check project name with `firebase projects:list`

## 📁 Project Structure

Your CSV should look like:
```csv
company_id,company_name,status
911,Acme Corporation,active
4355,Tech Solutions Inc,active
21,Global Services Ltd,active
```

The tool is ready to use and has been tested against your production Firebase project! 🎉