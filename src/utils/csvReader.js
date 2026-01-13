const fs = require('fs');
const csv = require('csv-parser');
const chalk = require('chalk');

/**
 * Read and parse CSV file to extract company IDs
 * @param {string} csvPath - Path to the CSV file
 * @param {string} columnName - Name of the column containing company IDs (default: 'company_id')
 * @returns {Promise<Array<string>>} Array of company IDs
 */
async function readCompanyIds(csvPath, columnName = 'company_id') {
    return new Promise((resolve, reject) => {
        const companyIds = [];
        const invalidRows = [];
        let rowCount = 0;

        console.log(chalk.blue(`📊 Reading CSV file: ${csvPath}`));
        
        if (!fs.existsSync(csvPath)) {
            return reject(new Error(`CSV file not found: ${csvPath}`));
        }

        fs.createReadStream(csvPath)
            .pipe(csv())
            .on('headers', (headers) => {
                console.log(chalk.gray(`📋 CSV Headers: ${headers.join(', ')}`));
                
                if (!headers.includes(columnName)) {
                    return reject(new Error(`Column '${columnName}' not found in CSV. Available columns: ${headers.join(', ')}`));
                }
            })
            .on('data', (row) => {
                rowCount++;
                const companyId = row[columnName];
                
                if (!companyId || companyId.trim() === '') {
                    invalidRows.push({ row: rowCount, reason: 'Empty company ID' });
                    return;
                }
                
                // Validate that company ID is numeric or alphanumeric
                const cleanId = companyId.toString().trim();
                if (!/^[a-zA-Z0-9]+$/.test(cleanId)) {
                    invalidRows.push({ 
                        row: rowCount, 
                        companyId: cleanId, 
                        reason: 'Contains invalid characters' 
                    });
                    return;
                }
                
                // Avoid duplicates
                if (!companyIds.includes(cleanId)) {
                    companyIds.push(cleanId);
                }
            })
            .on('end', () => {
                console.log(chalk.green(`✅ Successfully processed ${rowCount} rows`));
                console.log(chalk.green(`📈 Found ${companyIds.length} unique company IDs`));
                
                if (invalidRows.length > 0) {
                    console.log(chalk.yellow(`⚠️  ${invalidRows.length} invalid rows found:`));
                    invalidRows.slice(0, 5).forEach(invalid => {
                        console.log(chalk.yellow(`   Row ${invalid.row}: ${invalid.reason}${invalid.companyId ? ` (${invalid.companyId})` : ''}`));
                    });
                    if (invalidRows.length > 5) {
                        console.log(chalk.yellow(`   ... and ${invalidRows.length - 5} more`));
                    }
                }
                
                if (companyIds.length === 0) {
                    return reject(new Error('No valid company IDs found in CSV file'));
                }
                
                resolve(companyIds);
            })
            .on('error', (error) => {
                reject(new Error(`Error reading CSV file: ${error.message}`));
            });
    });
}

/**
 * Validate CSV file format and structure
 * @param {string} csvPath - Path to the CSV file
 * @param {string} columnName - Expected column name
 * @returns {Promise<Object>} Validation result with statistics
 */
async function validateCsvFile(csvPath, columnName = 'company_id') {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(csvPath)) {
            return reject(new Error(`CSV file not found: ${csvPath}`));
        }

        let headers = [];
        let rowCount = 0;
        let validIds = 0;
        let duplicates = 0;
        const seenIds = new Set();

        fs.createReadStream(csvPath)
            .pipe(csv())
            .on('headers', (csvHeaders) => {
                headers = csvHeaders;
            })
            .on('data', (row) => {
                rowCount++;
                const companyId = row[columnName];
                
                if (companyId && companyId.trim() !== '') {
                    const cleanId = companyId.toString().trim();
                    if (/^[a-zA-Z0-9]+$/.test(cleanId)) {
                        if (seenIds.has(cleanId)) {
                            duplicates++;
                        } else {
                            seenIds.add(cleanId);
                            validIds++;
                        }
                    }
                }
            })
            .on('end', () => {
                resolve({
                    headers,
                    totalRows: rowCount,
                    validIds,
                    duplicates,
                    hasRequiredColumn: headers.includes(columnName),
                    filePath: csvPath
                });
            })
            .on('error', reject);
    });
}

/**
 * Get preview of CSV data
 * @param {string} csvPath - Path to the CSV file
 * @param {number} limit - Number of rows to preview (default: 5)
 * @returns {Promise<Array>} Array of preview rows
 */
async function previewCsv(csvPath, limit = 5) {
    return new Promise((resolve, reject) => {
        const preview = [];
        
        if (!fs.existsSync(csvPath)) {
            return reject(new Error(`CSV file not found: ${csvPath}`));
        }

        fs.createReadStream(csvPath)
            .pipe(csv())
            .on('data', (row) => {
                if (preview.length < limit) {
                    preview.push(row);
                }
            })
            .on('end', () => {
                resolve(preview);
            })
            .on('error', reject);
    });
}

module.exports = {
    readCompanyIds,
    validateCsvFile,
    previewCsv
};