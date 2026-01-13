#!/usr/bin/env node

const { Command } = require('commander');
const chalk = require('chalk');
const inquirer = require('inquirer');
const ora = require('ora');
const fs = require('fs');
const path = require('path');

// Import utilities
const { readCompanyIds, validateCsvFile, previewCsv } = require('./utils/csvReader');
const { generateConditions, previewConditions, optimizeBatching } = require('./utils/regexGenerator');
const FirebaseCliClient = require('./utils/firebaseCliClient');

// Import configuration
const projectsConfig = require('./config/projects.json');

const program = new Command();

program
    .name('remote-config-condition-generator')
    .description('Generate and manage Firebase Remote Config conditions from CSV files')
    .version('1.0.0');

/**
 * Generate command - main functionality
 */
program
    .command('generate')
    .description('Generate Remote Config conditions from CSV file')
    .option('-c, --csv <file>', 'Path to CSV file containing company IDs')
    .option('-p, --project <project>', 'Firebase project name (talenta-staging or talenta-production)')
    .option('-n, --condition-name <name>', 'Base name for conditions (default: "Company Batch")')
    .option('-b, --batch-size <size>', 'Number of company IDs per condition (default: 25)', parseInt)
    .option('-col, --column <column>', 'CSV column name for company IDs (default: "company_id")')
    .option('--colors <colors>', 'Comma-separated list of colors to use')
    .option('--dry-run', 'Preview changes without applying them')
    .option('--backup', 'Create backup before applying changes')
    .option('--interactive', 'Use interactive mode')
    .action(async (options) => {
        try {
            console.log(chalk.blue.bold('🚀 Firebase Remote Config Condition Generator'));
            console.log(chalk.gray('='.repeat(50)));

            let config = { ...options };

            // Interactive mode
            if (options.interactive || (!options.csv || !options.project)) {
                config = await runInteractiveMode(config);
            }

            // Validate required parameters
            if (!config.csv) {
                console.error(chalk.red('❌ CSV file path is required'));
                process.exit(1);
            }

            if (!config.project) {
                console.error(chalk.red('❌ Project name is required'));
                process.exit(1);
            }

            // Get project configuration
            const projectConfig = getProjectConfig(config.project);
            
            // Set defaults
            const conditionName = config.conditionName || projectsConfig.defaults.conditionPrefix;
            const batchSize = config.batchSize || projectsConfig.defaults.batchSize;
            const columnName = config.column || projectsConfig.defaults.csvColumnName;
            const dryRun = config.dryRun || false;
            const backup = config.backup !== false; // Default to true

            console.log(chalk.blue(`\n📋 Configuration:`));
            console.log(chalk.gray(`   CSV File: ${config.csv}`));
            console.log(chalk.gray(`   Project: ${projectConfig.displayName} (${projectConfig.projectId})`));
            console.log(chalk.gray(`   Condition Name: ${conditionName}`));
            console.log(chalk.gray(`   Batch Size: ${batchSize}`));
            console.log(chalk.gray(`   Column: ${columnName}`));
            console.log(chalk.gray(`   Dry Run: ${dryRun ? 'Yes' : 'No'}`));
            console.log(chalk.gray(`   Backup: ${backup ? 'Yes' : 'No'}`));

            // Validate CSV file
            console.log(chalk.blue('\n📊 Validating CSV file...'));
            const csvValidation = await validateCsvFile(config.csv, columnName);
            
            if (!csvValidation.hasRequiredColumn) {
                console.error(chalk.red(`❌ Column '${columnName}' not found. Available columns: ${csvValidation.headers.join(', ')}`));
                process.exit(1);
            }

            console.log(chalk.green(`✅ CSV validation passed`));
            console.log(chalk.gray(`   Total rows: ${csvValidation.totalRows}`));
            console.log(chalk.gray(`   Valid IDs: ${csvValidation.validIds}`));
            if (csvValidation.duplicates > 0) {
                console.log(chalk.yellow(`   Duplicates: ${csvValidation.duplicates}`));
            }

            // Read company IDs from CSV
            console.log(chalk.blue('\n📥 Reading company IDs...'));
            const companyIds = await readCompanyIds(config.csv, columnName);

            // Preview conditions
            const preview = previewConditions(companyIds, { 
                batchSize, 
                conditionPrefix: conditionName,
                colors: config.colors ? config.colors.split(',') : projectConfig.defaultColors
            });

            console.log(chalk.blue('\n🔍 Preview:'));
            console.log(chalk.gray(`   Total Company IDs: ${preview.totalCompanyIds}`));
            console.log(chalk.gray(`   Total Batches: ${preview.totalBatches}`));
            console.log(chalk.gray(`   Average Batch Size: ${preview.avgBatchSize}`));
            console.log(chalk.gray(`   Last Batch Size: ${preview.lastBatchSize}`));

            if (preview.sampleCondition) {
                console.log(chalk.blue('\n📝 Sample Condition:'));
                console.log(chalk.gray(`   Name: ${preview.sampleCondition.name}`));
                console.log(chalk.gray(`   Color: ${preview.sampleCondition.color}`));
                console.log(chalk.gray(`   Expression: ${preview.sampleCondition.expression}`));
                console.log(chalk.gray(`   Company IDs: ${preview.sampleCondition.companyIds.slice(0, 5).join(', ')}${preview.sampleCondition.companyIds.length > 5 ? '...' : ''}`));
            }

            // Ask for confirmation if not in dry-run mode
            if (!dryRun && !config.interactive) {
                const { confirm } = await inquirer.prompt([{
                    type: 'confirm',
                    name: 'confirm',
                    message: `Do you want to proceed with adding ${preview.totalBatches} conditions to ${projectConfig.displayName}?`,
                    default: false
                }]);

                if (!confirm) {
                    console.log(chalk.yellow('⏹️  Operation cancelled'));
                    process.exit(0);
                }
            }

            // Initialize Firebase client
            console.log(chalk.blue('\n🔥 Connecting to Firebase...'));
            const firebaseClient = new FirebaseCliClient();
            await firebaseClient.initialize(projectConfig);

            // Create backup if requested
            if (backup && !dryRun) {
                console.log(chalk.blue('\n💾 Creating backup...'));
                const backupDir = path.resolve('./backups');
                if (!fs.existsSync(backupDir)) {
                    fs.mkdirSync(backupDir, { recursive: true });
                }
                await firebaseClient.backupTemplate(backupDir);
            }

            // Generate conditions
            console.log(chalk.blue('\n⚙️  Generating conditions...'));
            const conditions = generateConditions(companyIds, {
                batchSize,
                conditionPrefix: conditionName,
                colors: config.colors ? config.colors.split(',') : projectConfig.defaultColors
            });

            // Add conditions to Firebase
            console.log(chalk.blue(`\n🚀 ${dryRun ? 'Validating' : 'Adding'} conditions to Firebase...`));
            const spinner = ora(`${dryRun ? 'Validating' : 'Adding'} ${conditions.length} conditions...`).start();

            try {
                const result = await firebaseClient.addConditions(conditions, { dryRun });
                spinner.stop();

                if (result.success) {
                    if (dryRun) {
                        console.log(chalk.green(`✅ Validation successful!`));
                        console.log(chalk.gray(`   Conditions to add: ${result.conditionsToAdd}`));
                        console.log(chalk.gray(`   Existing conditions: ${result.existingConditions}`));
                        console.log(chalk.gray(`   Total after: ${result.totalAfter}`));
                    } else {
                        console.log(chalk.green(`🎉 Successfully added ${result.conditionsAdded} conditions!`));
                        console.log(chalk.gray(`   New version: ${result.newVersion}`));
                        console.log(chalk.gray(`   Total conditions: ${result.totalConditions}`));
                    }
                }
            } catch (error) {
                spinner.stop();
                throw error;
            } finally {
                await firebaseClient.cleanup();
            }

        } catch (error) {
            console.error(chalk.red(`\n❌ Error: ${error.message}`));
            process.exit(1);
        }
    });

/**
 * List command - show existing conditions
 */
program
    .command('list')
    .description('List existing Remote Config conditions')
    .option('-p, --project <project>', 'Firebase project name')
    .option('--stats', 'Show detailed statistics')
    .action(async (options) => {
        try {
            if (!options.project) {
                console.error(chalk.red('❌ Project name is required'));
                process.exit(1);
            }

            const projectConfig = getProjectConfig(options.project);
            
            console.log(chalk.blue.bold('📋 Remote Config Conditions'));
            console.log(chalk.gray('='.repeat(40)));
            console.log(chalk.gray(`Project: ${projectConfig.displayName} (${projectConfig.projectId})`));

            const firebaseClient = new FirebaseCliClient();
            await firebaseClient.initialize(projectConfig);

            if (options.stats) {
                await firebaseClient.getConditionStats();
            } else {
                await firebaseClient.listConditions();
            }

            await firebaseClient.cleanup();

        } catch (error) {
            console.error(chalk.red(`\n❌ Error: ${error.message}`));
            process.exit(1);
        }
    });

/**
 * Preview command - preview CSV and generated conditions
 */
program
    .command('preview')
    .description('Preview CSV file and generated conditions without connecting to Firebase')
    .option('-c, --csv <file>', 'Path to CSV file containing company IDs')
    .option('-b, --batch-size <size>', 'Number of company IDs per condition (default: 25)', parseInt)
    .option('-col, --column <column>', 'CSV column name for company IDs (default: "company_id")')
    .action(async (options) => {
        try {
            if (!options.csv) {
                console.error(chalk.red('❌ CSV file path is required'));
                process.exit(1);
            }

            const batchSize = options.batchSize || projectsConfig.defaults.batchSize;
            const columnName = options.column || projectsConfig.defaults.csvColumnName;

            console.log(chalk.blue.bold('🔍 CSV Preview'));
            console.log(chalk.gray('='.repeat(30)));

            // Show CSV preview
            const csvPreview = await previewCsv(options.csv, 5);
            console.log(chalk.blue('\n📊 CSV Preview (first 5 rows):'));
            console.table(csvPreview);

            // Validate and read CSV
            const csvValidation = await validateCsvFile(options.csv, columnName);
            const companyIds = await readCompanyIds(options.csv, columnName);

            // Show optimization suggestions
            const optimization = optimizeBatching(companyIds);
            console.log(chalk.blue('\n💡 Optimization Suggestions:'));
            console.log(chalk.gray(`   Recommended batch size: ${optimization.recommendedBatchSize}`));
            optimization.reasoning.forEach(reason => {
                console.log(chalk.gray(`   • ${reason}`));
            });

            // Show preview with current settings
            const preview = previewConditions(companyIds, { batchSize });
            console.log(chalk.blue('\n📈 Condition Preview:'));
            console.log(chalk.gray(`   Total Company IDs: ${preview.totalCompanyIds}`));
            console.log(chalk.gray(`   Total Batches: ${preview.totalBatches}`));
            console.log(chalk.gray(`   Batch Size: ${batchSize}`));
            console.log(chalk.gray(`   Estimated API calls: ${preview.estimatedApiCalls}`));

        } catch (error) {
            console.error(chalk.red(`\n❌ Error: ${error.message}`));
            process.exit(1);
        }
    });

/**
 * Helper functions
 */

/**
 * Get project configuration by name
 * @param {string} projectName - Project name
 * @returns {Object} Project configuration
 */
function getProjectConfig(projectName) {
    const projectConfig = projectsConfig.projects[projectName];
    if (!projectConfig) {
        console.error(chalk.red(`❌ Unknown project: ${projectName}`));
        console.log(chalk.gray('Available projects:'));
        Object.keys(projectsConfig.projects).forEach(name => {
            console.log(chalk.gray(`   • ${name}`));
        });
        process.exit(1);
    }
    return projectConfig;
}

/**
 * Run interactive mode to collect configuration
 * @param {Object} initialConfig - Initial configuration
 * @returns {Object} Updated configuration
 */
async function runInteractiveMode(initialConfig) {
    console.log(chalk.blue('\n🤖 Interactive Mode'));
    console.log(chalk.gray('Let\'s configure your Remote Config condition generation...'));

    const questions = [];

    if (!initialConfig.project) {
        questions.push({
            type: 'list',
            name: 'project',
            message: 'Select Firebase project:',
            choices: Object.keys(projectsConfig.projects).map(key => ({
                name: `${projectsConfig.projects[key].displayName} (${key})`,
                value: key
            }))
        });
    }

    if (!initialConfig.csv) {
        questions.push({
            type: 'input',
            name: 'csv',
            message: 'Path to CSV file:',
            validate: (input) => {
                if (!input) return 'CSV file path is required';
                if (!fs.existsSync(input)) return 'File does not exist';
                return true;
            }
        });
    }

    questions.push(
        {
            type: 'input',
            name: 'conditionName',
            message: 'Base name for conditions:',
            default: initialConfig.conditionName || projectsConfig.defaults.conditionPrefix
        },
        {
            type: 'number',
            name: 'batchSize',
            message: 'Company IDs per condition:',
            default: initialConfig.batchSize || projectsConfig.defaults.batchSize,
            validate: (input) => input > 0 ? true : 'Batch size must be greater than 0'
        },
        {
            type: 'input',
            name: 'column',
            message: 'CSV column name for company IDs:',
            default: initialConfig.column || projectsConfig.defaults.csvColumnName
        },
        {
            type: 'confirm',
            name: 'dryRun',
            message: 'Run in dry-run mode (preview only)?',
            default: initialConfig.dryRun || false
        },
        {
            type: 'confirm',
            name: 'backup',
            message: 'Create backup before applying changes?',
            default: initialConfig.backup !== false,
            when: (answers) => !answers.dryRun
        }
    );

    const answers = await inquirer.prompt(questions);
    return { ...initialConfig, ...answers };
}

/**
 * Handle uncaught errors
 */
process.on('uncaughtException', (error) => {
    console.error(chalk.red('\n💥 Uncaught Exception:'), error.message);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error(chalk.red('\n💥 Unhandled Rejection at:'), promise, 'reason:', reason);
    process.exit(1);
});

// Parse command line arguments
program.parse();