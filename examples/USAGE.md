# Usage Examples

This document provides examples of how to use the Firebase Remote Config Condition Generator.

## Basic Usage

### 1. Generate conditions from CSV file

```bash
npm start -- generate --csv examples/companies.csv --project talenta-staging
```

This will:
- Read company IDs from the CSV file
- Create batches of 25 company IDs each
- Generate Remote Config conditions with regex patterns
- Add them to the Talenta Staging project

### 2. Use custom batch size

```bash
npm start -- generate --csv examples/companies.csv --project talenta-production --batch-size 30
```

### 3. Custom condition naming

```bash
npm start -- generate --csv examples/companies.csv --project talenta-staging --condition-name "Disabled Companies"
```

### 4. Dry run (preview without changes)

```bash
npm start -- generate --csv examples/companies.csv --project talenta-staging --dry-run
```

## Advanced Usage

### 5. Custom CSV column

If your CSV uses a different column name:

```bash
npm start -- generate --csv my-companies.csv --project talenta-staging --column company_code
```

### 6. Custom colors

```bash
npm start -- generate --csv examples/companies.csv --project talenta-staging --colors "BLUE,GREEN,PURPLE,ORANGE"
```

### 7. Interactive mode

```bash
npm start -- generate --interactive
```

## Other Commands

### List existing conditions

```bash
npm start -- list --project talenta-staging
```

### Show detailed statistics

```bash
npm start -- list --project talenta-production --stats
```

### Preview CSV and conditions

```bash
npm start -- preview --csv examples/companies.csv --batch-size 20
```

## Example CSV Formats

### Standard format
```csv
company_id,company_name
911,Company A
4355,Company B
21,Company C
```

### With additional columns
```csv
company_id,company_name,status,region
911,Company A,active,US
4355,Company B,active,EU
21,Company C,inactive,APAC
```

### Different column name
```csv
company_code,name,type
ABC123,Company A,premium
DEF456,Company B,standard
GHI789,Company C,trial
```

## Expected Results

When you run the generator, it will create conditions like:

**Condition Name:** Company Batch 1
**Expression:** `app.userProperty.company_id =~ /^21$|^911$|^1001$|^1111$|^1122$|^1234$/`
**Color:** BLUE

**Condition Name:** Company Batch 2  
**Expression:** `app.userProperty.company_id =~ /^2002$|^2222$|^3003$|^3333$|^3344$|^4004$/`
**Color:** GREEN

And so on...

## Tips

1. **Always run with --dry-run first** to preview changes
2. **Use --backup** to create backups before making changes (enabled by default)
3. **Keep batch sizes reasonable** (15-30) for better performance
4. **Use descriptive condition names** to make them easy to identify
5. **Check existing conditions** with the list command before adding new ones

## Troubleshooting

### Common Issues

1. **"Column 'company_id' not found"**
   - Use `--column` parameter to specify the correct column name
   - Check your CSV headers

2. **"No valid company IDs found"**
   - Ensure company IDs contain only alphanumeric characters
   - Check for empty rows or invalid data

3. **"Validation error: Name already exists"**
   - Choose a different condition name or check existing conditions first

4. **Firebase authentication errors**
   - Make sure you're logged in: `firebase login`
   - Verify service account key path in config