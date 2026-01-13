const { spawn } = require('child_process');
const chalk = require('chalk');
const fs = require('fs');

class FirebaseCliClient {
    constructor() {
        this.projectId = null;
    }

    /**
     * Initialize Firebase CLI client
     * @param {Object} config - Configuration object
     * @param {string} config.projectId - Firebase project ID
     */
    async initialize(config) {
        const { projectId } = config;
        this.projectId = projectId;

        console.log(chalk.blue(`🔥 Using Firebase CLI for project: ${projectId}`));

        // Check if Firebase CLI is installed and authenticated
        try {
            const projects = await this.runCommand(['projects:list']);
            console.log(chalk.green(`✅ Firebase CLI authenticated`));
            
            // Check if the specific project exists in the output
            if (!projects.includes(projectId)) {
                console.log(chalk.yellow(`   ⚠️  Project ${projectId} not found in accessible projects`));
                console.log(chalk.gray(`   💡 Available projects: Run 'firebase projects:list' to see all projects`));
            }
        } catch (error) {
            console.error(chalk.red(`❌ Firebase CLI authentication failed`));
            console.log(chalk.yellow(`   💡 Please run: firebase login`));
            throw new Error('Firebase CLI authentication required');
        }
    }

    /**
     * Get current Remote Config template
     * @returns {Promise<Object>} Remote Config template
     */
    async getTemplate() {
        console.log(chalk.blue(`📥 Fetching Remote Config template...`));
        
        try {
            // Use temporary file to get JSON output
            const tempFile = `/tmp/remote-config-${Date.now()}.json`;
            
            await this.runCommand(['remoteconfig:get', '--project', this.projectId, '--output', tempFile]);
            
            // Read the JSON file
            const templateJson = fs.readFileSync(tempFile, 'utf8');
            const template = JSON.parse(templateJson);
            
            // Clean up temp file
            fs.unlinkSync(tempFile);
            
            console.log(chalk.green(`✅ Template fetched successfully`));
            
            // Handle different version structures
            if (template.version) {
                if (template.version.versionNumber) {
                    console.log(chalk.gray(`   📊 Version: ${template.version.versionNumber}`));
                } else {
                    console.log(chalk.gray(`   📊 Version: ${template.version}`));
                }
                
                if (template.version.updateTime) {
                    console.log(chalk.gray(`   📅 Last modified: ${new Date(template.version.updateTime).toLocaleString()}`));
                }
                
                if (template.version.updateUser && template.version.updateUser.email) {
                    console.log(chalk.gray(`   👤 Last modified by: ${template.version.updateUser.email}`));
                }
            } else {
                console.log(chalk.gray(`   📊 Template retrieved (version info not available)`));
            }
            
            return template;
        } catch (error) {
            console.error(chalk.red(`❌ Failed to fetch template: ${error.message}`));
            throw error;
        }
    }

    /**
     * List all existing conditions
     * @returns {Promise<Array>} Array of condition objects
     */
    async listConditions() {
        const template = await this.getTemplate();
        const conditions = template.conditions || [];
        
        console.log(chalk.blue(`📋 Found ${conditions.length} existing conditions:`));
        conditions.forEach((condition, index) => {
            console.log(chalk.gray(`   ${index + 1}. ${condition.name} (${condition.tagColor})`));
            if (condition.expression) {
                console.log(chalk.gray(`      Expression: ${condition.expression.substring(0, 80)}${condition.expression.length > 80 ? '...' : ''}`));
            }
        });
        
        return conditions;
    }

    /**
     * Add new conditions to Remote Config
     * @param {Array<Object>} newConditions - Array of condition objects to add
     * @param {Object} options - Additional options
     * @param {boolean} options.dryRun - If true, only validate without applying changes
     * @returns {Promise<Object>} Result of the operation
     */
    async addConditions(newConditions, options = {}) {
        const { dryRun = false } = options;
        
        if (!Array.isArray(newConditions) || newConditions.length === 0) {
            throw new Error('New conditions array is required and cannot be empty');
        }

        try {
            console.log(chalk.blue(`🔄 ${dryRun ? 'Validating' : 'Adding'} ${newConditions.length} new conditions...`));

            // Get current template
            const template = await this.getTemplate();
            const existingConditions = template.conditions || [];
            const existingNames = existingConditions.map(c => c.name);

            // Validate new conditions
            const validationErrors = [];
            const processedConditions = [];

            for (let i = 0; i < newConditions.length; i++) {
                const condition = newConditions[i];
                const conditionName = condition.name;

                // Validate required fields
                if (!conditionName) {
                    validationErrors.push(`Condition ${i + 1}: Missing name`);
                    continue;
                }

                if (!condition.expression) {
                    validationErrors.push(`Condition ${i + 1} (${conditionName}): Missing expression`);
                    continue;
                }

                // Check for duplicate names
                if (existingNames.includes(conditionName)) {
                    validationErrors.push(`Condition ${i + 1} (${conditionName}): Name already exists`);
                    continue;
                }

                // Check for duplicates in the new conditions batch
                if (processedConditions.find(c => c.name === conditionName)) {
                    validationErrors.push(`Condition ${i + 1} (${conditionName}): Duplicate name in batch`);
                    continue;
                }

                // Convert to Firebase Remote Config format
                const firebaseCondition = {
                    name: conditionName,
                    expression: condition.expression,
                    tagColor: condition.color || 'BLUE'
                };

                processedConditions.push(firebaseCondition);
                console.log(chalk.gray(`   ✓ ${conditionName} (${firebaseCondition.tagColor})`));
            }

            if (validationErrors.length > 0) {
                console.error(chalk.red(`❌ Validation errors found:`));
                validationErrors.forEach(error => console.error(chalk.red(`   • ${error}`)));
                throw new Error(`${validationErrors.length} validation error(s) found`);
            }

            if (dryRun) {
                console.log(chalk.yellow(`🔍 Dry run completed successfully`));
                return {
                    success: true,
                    dryRun: true,
                    conditionsToAdd: processedConditions.length,
                    existingConditions: existingConditions.length,
                    totalAfter: existingConditions.length + processedConditions.length
                };
            }

            // Add new conditions to the template
            template.conditions = [...existingConditions, ...processedConditions];

            // Write template to temporary file
            const tempFile = `/tmp/remote-config-temp-${Date.now()}.json`;
            fs.writeFileSync(tempFile, JSON.stringify(template, null, 2));

            try {
                // Deploy the updated template using Firebase CLI
                const deployOutput = await this.runCommand([
                    'remoteconfig:set', 
                    tempFile, 
                    '--project', 
                    this.projectId
                ]);

                console.log(chalk.green(`🚀 Template deployed successfully`));
                
                // Clean up temp file
                fs.unlinkSync(tempFile);

                // Get the new template to confirm changes
                const updatedTemplate = await this.getTemplate();

                return {
                    success: true,
                    dryRun: false,
                    conditionsAdded: processedConditions.length,
                    existingConditions: existingConditions.length,
                    totalConditions: updatedTemplate.conditions.length,
                    newVersion: updatedTemplate.version
                };

            } catch (deployError) {
                // Clean up temp file on error
                if (fs.existsSync(tempFile)) {
                    fs.unlinkSync(tempFile);
                }
                throw deployError;
            }

        } catch (error) {
            console.error(chalk.red(`❌ Failed to add conditions: ${error.message}`));
            throw error;
        }
    }

    /**
     * Get condition statistics
     * @returns {Promise<Object>} Statistics about current conditions
     */
    async getConditionStats() {
        try {
            const conditions = await this.listConditions();
            
            const stats = {
                total: conditions.length,
                byColor: {},
                byType: {
                    companyId: 0,
                    other: 0
                }
            };

            conditions.forEach(condition => {
                // Count by color
                const color = condition.tagColor || 'UNKNOWN';
                stats.byColor[color] = (stats.byColor[color] || 0) + 1;

                // Count by type (check if expression contains company_id)
                if (condition.expression && condition.expression.includes('company_id')) {
                    stats.byType.companyId++;
                } else {
                    stats.byType.other++;
                }
            });

            console.log(chalk.blue(`📊 Condition Statistics:`));
            console.log(chalk.gray(`   Total: ${stats.total}`));
            console.log(chalk.gray(`   Company ID conditions: ${stats.byType.companyId}`));
            console.log(chalk.gray(`   Other conditions: ${stats.byType.other}`));
            
            Object.entries(stats.byColor).forEach(([color, count]) => {
                console.log(chalk.gray(`   ${color}: ${count}`));
            });

            return stats;
        } catch (error) {
            console.error(chalk.red(`❌ Failed to get condition stats: ${error.message}`));
            throw error;
        }
    }

    /**
     * Backup current Remote Config template to file
     * @param {string} backupPath - Path to save backup file
     * @returns {Promise<string>} Path to backup file
     */
    async backupTemplate(backupPath) {
        try {
            const template = await this.getTemplate();
            const path = require('path');

            // Generate backup filename if path is a directory
            if (fs.existsSync(backupPath) && fs.statSync(backupPath).isDirectory()) {
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                backupPath = path.join(backupPath, `remote-config-backup-${timestamp}.json`);
            }

            // Save backup
            fs.writeFileSync(backupPath, JSON.stringify(template, null, 2));
            console.log(chalk.green(`✅ Backup saved to: ${backupPath}`));
            
            return backupPath;
        } catch (error) {
            console.error(chalk.red(`❌ Failed to backup template: ${error.message}`));
            throw error;
        }
    }

    /**
     * Run Firebase CLI command
     * @param {Array<string>} args - Command arguments
     * @returns {Promise<string>} Command output
     */
    async runCommand(args) {
        return new Promise((resolve, reject) => {
            const child = spawn('firebase', args, {
                stdio: ['pipe', 'pipe', 'pipe'],
                cwd: process.cwd()
            });

            let stdout = '';
            let stderr = '';

            child.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            child.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve(stdout);
                } else {
                    reject(new Error(`Firebase CLI command failed (exit code ${code}): ${stderr || stdout}`));
                }
            });

            child.on('error', (error) => {
                reject(new Error(`Failed to run Firebase CLI: ${error.message}`));
            });
        });
    }

    /**
     * Clean up (no-op for CLI client)
     */
    async cleanup() {
        console.log(chalk.gray(`🧹 Firebase CLI session closed`));
    }
}

module.exports = FirebaseCliClient;