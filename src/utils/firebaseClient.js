const admin = require('firebase-admin');
const chalk = require('chalk');

class FirebaseRemoteConfigClient {
    constructor() {
        this.app = null;
        this.remoteConfig = null;
        this.initialized = false;
    }

    /**
     * Initialize Firebase Admin SDK
     * @param {Object} config - Configuration object
     * @param {string} config.projectId - Firebase project ID
     * @param {string} config.serviceAccountPath - Path to service account key file (optional)
     */
    async initialize(config) {
        try {
            const { projectId, serviceAccountPath } = config;

            console.log(chalk.blue(`🔥 Initializing Firebase for project: ${projectId}`));

            // Initialize Firebase Admin SDK
            const appConfig = { projectId };
            
            if (serviceAccountPath && require('fs').existsSync(serviceAccountPath)) {
                const serviceAccount = require(serviceAccountPath);
                appConfig.credential = admin.credential.cert(serviceAccount);
                console.log(chalk.gray(`   📱 Using service account: ${serviceAccount.client_email}`));
            } else {
                // Try to use refresh token from Firebase CLI
                try {
                    const os = require('os');
                    const path = require('path');
                    const fs = require('fs');
                    
                    // Try to read Firebase CLI tokens
                    const firebaseConfigPath = path.join(os.homedir(), '.config', 'firebase');
                    if (fs.existsSync(firebaseConfigPath)) {
                        console.log(chalk.gray(`   📱 Using Firebase CLI authentication`));
                        // Use applicationDefault which should work with Firebase CLI auth
                        appConfig.credential = admin.credential.applicationDefault();
                    } else {
                        console.log(chalk.yellow(`   ⚠️  Firebase CLI not found, please run: firebase login`));
                        throw new Error('Firebase CLI authentication not found. Please run "firebase login"');
                    }
                } catch (authError) {
                    console.log(chalk.yellow(`   ⚠️  Application default credentials not available`));
                    console.log(chalk.yellow(`   💡 Please run: firebase login --reauth`));
                    throw new Error('Firebase authentication required. Run "firebase login --reauth"');
                }
            }

            this.app = admin.initializeApp(appConfig, `app-${Date.now()}`);
            this.remoteConfig = admin.remoteConfig(this.app);
            this.initialized = true;

            console.log(chalk.green(`✅ Firebase initialized successfully`));
        } catch (error) {
            console.error(chalk.red(`❌ Failed to initialize Firebase: ${error.message}`));
            throw error;
        }
    }

    /**
     * Get current Remote Config template
     * @returns {Promise<Object>} Remote Config template
     */
    async getTemplate() {
        if (!this.initialized) {
            throw new Error('Firebase not initialized. Call initialize() first.');
        }

        try {
            console.log(chalk.blue(`📥 Fetching current Remote Config template...`));
            const template = await this.remoteConfig.getTemplate();
            
            console.log(chalk.green(`✅ Template fetched successfully`));
            console.log(chalk.gray(`   📊 Version: ${template.version}`));
            console.log(chalk.gray(`   📅 Last modified: ${new Date(template.lastModifiedTime).toLocaleString()}`));
            console.log(chalk.gray(`   👤 Last modified by: ${template.lastModifiedUser.email}`));
            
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
        });
        
        return conditions;
    }

    /**
     * Add new conditions to Remote Config without removing existing ones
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

            // Validate and publish the updated template
            const validationResult = await this.remoteConfig.validateTemplate(template);
            console.log(chalk.green(`✅ Template validation successful`));

            const publishedTemplate = await this.remoteConfig.publishTemplate(template);
            console.log(chalk.green(`🚀 Template published successfully`));
            console.log(chalk.gray(`   📊 New version: ${publishedTemplate.version}`));
            console.log(chalk.gray(`   📈 Total conditions: ${publishedTemplate.conditions.length}`));

            return {
                success: true,
                dryRun: false,
                conditionsAdded: processedConditions.length,
                existingConditions: existingConditions.length,
                totalConditions: publishedTemplate.conditions.length,
                newVersion: publishedTemplate.version
            };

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
            const fs = require('fs');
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
     * Clean up Firebase connection
     */
    async cleanup() {
        if (this.app) {
            await this.app.delete();
            console.log(chalk.gray(`🧹 Firebase connection closed`));
        }
    }
}

module.exports = FirebaseRemoteConfigClient;