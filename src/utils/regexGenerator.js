const chalk = require('chalk');

/**
 * Generate regex pattern from array of company IDs
 * @param {Array<string>} companyIds - Array of company IDs
 * @returns {string} Regex pattern like '^911$|^4355$|^21$'
 */
function generateRegexPattern(companyIds) {
    if (!Array.isArray(companyIds) || companyIds.length === 0) {
        throw new Error('Company IDs array is required and cannot be empty');
    }
    
    // Sort company IDs for consistent output and better readability
    const sortedIds = [...companyIds].sort((a, b) => {
        // Sort numerically if both are numbers, otherwise alphabetically
        const aNum = parseInt(a);
        const bNum = parseInt(b);
        
        if (!isNaN(aNum) && !isNaN(bNum)) {
            return aNum - bNum;
        }
        return a.localeCompare(b);
    });
    
    // Escape special regex characters and create pattern
    const escapedIds = sortedIds.map(id => escapeRegexChars(id.toString()));
    return `^${escapedIds.join('$|^')}$`;
}

/**
 * Batch company IDs into groups of specified size
 * @param {Array<string>} companyIds - Array of company IDs
 * @param {number} batchSize - Size of each batch (default: 25)
 * @returns {Array<Array<string>>} Array of batches
 */
function batchCompanyIds(companyIds, batchSize = 25) {
    if (!Array.isArray(companyIds)) {
        throw new Error('Company IDs must be an array');
    }
    
    if (batchSize <= 0) {
        throw new Error('Batch size must be greater than 0');
    }
    
    const batches = [];
    for (let i = 0; i < companyIds.length; i += batchSize) {
        batches.push(companyIds.slice(i, i + batchSize));
    }
    
    return batches;
}

/**
 * Generate conditions from company IDs with batching
 * @param {Array<string>} companyIds - Array of company IDs
 * @param {Object} options - Configuration options
 * @param {number} options.batchSize - Size of each batch (default: 25)
 * @param {string} options.conditionPrefix - Prefix for condition names (default: 'Batch')
 * @param {Array<string>} options.colors - Array of colors to cycle through
 * @returns {Array<Object>} Array of condition objects
 */
function generateConditions(companyIds, options = {}) {
    const {
        batchSize = 25,
        conditionPrefix = 'Company Batch',
        colors = ['BLUE', 'GREEN', 'ORANGE', 'PINK', 'PURPLE', 'TEAL', 'BROWN', 'CYAN', 'DEEP_ORANGE', 'DEEP_PURPLE']
    } = options;
    
    console.log(chalk.blue(`🔄 Batching ${companyIds.length} company IDs into groups of ${batchSize}`));
    
    const batches = batchCompanyIds(companyIds, batchSize);
    const conditions = [];
    
    batches.forEach((batch, index) => {
        const batchNumber = index + 1;
        const regexPattern = generateRegexPattern(batch);
        const colorIndex = index % colors.length;
        
        const condition = {
            name: `${conditionPrefix} ${batchNumber}`,
            expression: `app.userProperty.company_id =~ /${regexPattern}/`,
            color: colors[colorIndex],
            companyIds: batch,
            regexPattern: regexPattern
        };
        
        conditions.push(condition);
        
        console.log(chalk.gray(`   📦 Batch ${batchNumber}: ${batch.length} IDs → ${colors[colorIndex]}`));
    });
    
    console.log(chalk.green(`✅ Generated ${conditions.length} conditions from ${companyIds.length} company IDs`));
    
    return conditions;
}

/**
 * Escape special regex characters in a string
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
function escapeRegexChars(str) {
    // Escape special regex characters: . * + ? ^ $ { } ( ) | [ ] \
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validate regex pattern
 * @param {string} pattern - Regex pattern to validate
 * @returns {boolean} True if pattern is valid
 */
function validateRegexPattern(pattern) {
    try {
        new RegExp(pattern);
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * Generate preview of conditions without creating them
 * @param {Array<string>} companyIds - Array of company IDs
 * @param {Object} options - Configuration options
 * @returns {Object} Preview statistics and sample conditions
 */
function previewConditions(companyIds, options = {}) {
    const { batchSize = 25 } = options;
    const batches = batchCompanyIds(companyIds, batchSize);
    const sampleCondition = batches.length > 0 ? generateConditions([...batches[0]], { ...options, conditionPrefix: 'Sample' })[0] : null;
    
    return {
        totalCompanyIds: companyIds.length,
        totalBatches: batches.length,
        batchSize: batchSize,
        avgBatchSize: Math.round(companyIds.length / batches.length),
        lastBatchSize: batches[batches.length - 1]?.length || 0,
        sampleCondition: sampleCondition,
        estimatedApiCalls: batches.length
    };
}

/**
 * Optimize batching based on company ID distribution
 * @param {Array<string>} companyIds - Array of company IDs
 * @returns {Object} Optimization suggestions
 */
function optimizeBatching(companyIds) {
    const suggestions = {
        recommendedBatchSize: 25,
        reasoning: [],
        alternatives: []
    };
    
    const totalIds = companyIds.length;
    
    if (totalIds <= 10) {
        suggestions.recommendedBatchSize = totalIds;
        suggestions.reasoning.push('Small dataset: using single batch');
    } else if (totalIds <= 50) {
        suggestions.recommendedBatchSize = Math.ceil(totalIds / 2);
        suggestions.reasoning.push('Medium dataset: using 2 batches for better organization');
    } else if (totalIds <= 100) {
        suggestions.recommendedBatchSize = 25;
        suggestions.reasoning.push('Standard batch size works well for this dataset');
    } else {
        // For larger datasets, consider regex complexity and Firebase limits
        suggestions.recommendedBatchSize = 20;
        suggestions.reasoning.push('Large dataset: using smaller batches for better performance');
        
        suggestions.alternatives.push({
            batchSize: 30,
            batches: Math.ceil(totalIds / 30),
            reason: 'Fewer conditions but longer regex patterns'
        });
        
        suggestions.alternatives.push({
            batchSize: 15,
            batches: Math.ceil(totalIds / 15),
            reason: 'More conditions but simpler regex patterns'
        });
    }
    
    return suggestions;
}

module.exports = {
    generateRegexPattern,
    batchCompanyIds,
    generateConditions,
    escapeRegexChars,
    validateRegexPattern,
    previewConditions,
    optimizeBatching
};