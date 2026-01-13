# Firebase Remote Config Condition Generator

A powerful tool to generate and manage Firebase Remote Config conditions from CSV files, specifically designed for company-based user segmentation.

## Features

- 📊 **CSV Processing**: Read company IDs from CSV files
- 🔄 **Batch Processing**: Automatically group company IDs (25 per condition by default)
- 🎯 **Regex Generation**: Create optimized regex patterns for Remote Config conditions
- 🔥 **Firebase Integration**: Seamlessly add conditions to existing Firebase projects
- 🛡️ **Safe Updates**: Add new conditions without removing existing ones
- 🎨 **Color Coding**: Assign colors to conditions for easy visual identification
- ⚡ **Multi-Project Support**: Support for both staging and production environments

## Installation

```bash
npm install
```

## Configuration

1. Set up your Firebase service account key
2. Configure project settings in `config/projects.json`
3. Prepare your CSV file with company IDs

## Usage

### Generate conditions from CSV

```bash
npm start -- generate --csv companies.csv --project talenta-staging --condition-name "New Company Batch"
```

### List existing conditions

```bash
npm start -- list --project talenta-production
```

### Batch generate with custom size

```bash
npm start -- generate --csv companies.csv --project talenta-staging --batch-size 30 --condition-prefix "Batch"
```

## CSV Format

Your CSV file should have a column named `company_id` (or specify custom column name):

```csv
company_id,company_name
911,Company A
4355,Company B
21,Company C
870,Company D
5992,Company E
```

## Examples

The generated regex conditions will look like:
```
^911$|^4355$|^21$|^870$|^5992$
```

## Project Structure

```
├── src/
│   ├── index.js           # Main CLI application
│   ├── utils/
│   │   ├── csvReader.js   # CSV processing utilities
│   │   ├── regexGenerator.js # Regex pattern generation
│   │   └── firebaseClient.js # Firebase API integration
│   └── config/
│       └── projects.json  # Project configurations
├── examples/
│   └── companies.csv      # Sample CSV file
└── README.md
```

## License

MIT