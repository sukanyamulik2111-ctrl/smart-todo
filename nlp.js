/**
 * Smart Todo NLP Parser
 * Extracts tags, priorities, and due dates from a task input string.
 */

window.SmartNLP = (function() {
    
    // Priority mappings
    const PRIORITY_PATTERNS = [
        { pattern: /(?:^|\s)!high\b/i, value: 'high' },
        { pattern: /(?:^|\s)!medium\b/i, value: 'medium' },
        { pattern: /(?:^|\s)!low\b/i, value: 'low' },
        { pattern: /(?:^|\s)!!!(?:\s|$)/, value: 'high' },
        { pattern: /(?:^|\s)!!(?:\s|$)/, value: 'medium' },
        { pattern: /(?:^|\s)!(?:\s|$)/, value: 'low' }
    ];

    /**
     * Parse a natural language input string into a structured task object.
     * @param {string} input - The raw text input from the user.
     * @returns {Object} Structured data: { title, dueDate, priority, tags }
     */
    function parse(input) {
        if (!input) {
            return {
                title: '',
                dueDate: null,
                priority: 'none',
                tags: []
            };
        }

        let title = input.trim();
        let tags = [];
        let priority = 'none';
        let dueDate = null;

        // 1. Extract Tags (#tag)
        const tagRegex = /#([a-zA-Z0-9_\-]+)/g;
        let tagMatch;
        while ((tagMatch = tagRegex.exec(input)) !== null) {
            tags.push(tagMatch[1].toLowerCase());
        }
        // Remove tags from title
        title = title.replace(tagRegex, '');

        // 2. Extract Priority (!high, !, etc.)
        for (const item of PRIORITY_PATTERNS) {
            if (item.pattern.test(title)) {
                priority = item.value;
                title = title.replace(item.pattern, '');
                break; // Use the highest priority match
            }
        }

        // 3. Extract Due Date and Time
        const parsingResult = extractDueDate(title);
        if (parsingResult) {
            dueDate = parsingResult.date;
            // Clean up the text by removing the matched date/time sub-strings
            title = parsingResult.cleanedText;
        }

        // Clean up title whitespace
        title = title.replace(/\s+/g, ' ').trim();

        return {
            title: title || 'Untitled Task',
            dueDate: dueDate,
            priority: priority,
            tags: [...new Set(tags)] // Unique tags
        };
    }

    /**
     * Extracts date and time from the text.
     * @param {string} text - Cleaned text.
     * @returns {Object|null} { date: Date, cleanedText: string }
     */
    function extractDueDate(text) {
        let tempText = text.toLowerCase();
        let now = new Date();
        let targetDate = new Date();
        let dateMatched = false;
        let timeMatched = false;
        let matchStr = '';

        // Helper to reset time to start of day
        const setToStartOfDay = (d) => {
            d.setHours(9, 0, 0, 0); // Default to 9:00 AM
        };

        // 1. Match Relative Durations: "in X minutes/hours/days"
        const inPattern = /\bin\s+(\d+)\s*(min|minute|minutes|hr|hour|hours|day|days)\b/i;
        const inMatch = text.match(inPattern);
        if (inMatch) {
            const amount = parseInt(inMatch[1], 10);
            const unit = inMatch[2].toLowerCase();
            
            if (unit.startsWith('min')) {
                targetDate.setMinutes(now.getMinutes() + amount);
            } else if (unit.startsWith('hr') || unit.startsWith('hour')) {
                targetDate.setHours(now.getHours() + amount);
            } else if (unit.startsWith('day')) {
                targetDate.setDate(now.getDate() + amount);
            }
            return {
                date: targetDate,
                cleanedText: text.replace(inMatch[0], '')
            };
        }

        // 2. Match Day keywords: "today", "tomorrow", "tonight"
        let dateKeywordMatch = null;
        if (/\btoday\b/i.test(tempText)) {
            dateKeywordMatch = 'today';
            matchStr = text.match(/\btoday\b/i)[0];
        } else if (/\btomorrow\b/i.test(tempText)) {
            dateKeywordMatch = 'tomorrow';
            targetDate.setDate(now.getDate() + 1);
            matchStr = text.match(/\btomorrow\b/i)[0];
        } else if (/\btonight\b/i.test(tempText)) {
            dateKeywordMatch = 'tonight';
            targetDate.setHours(20, 0, 0, 0); // Tonight is 8:00 PM
            timeMatched = true;
            matchStr = text.match(/\btonight\b/i)[0];
        }

        if (dateKeywordMatch) {
            dateMatched = true;
            if (!timeMatched) setToStartOfDay(targetDate);
            tempText = tempText.replace(matchStr.toLowerCase(), '');
            text = text.replace(matchStr, '');
        }

        // 3. Match Day of Week: "next monday", "on Friday", "this Saturday", etc.
        const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const dayOfWeekRegex = /\b(next\s+|on\s+|this\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i;
        const dayOfWeekMatch = text.match(dayOfWeekRegex);

        if (!dateMatched && dayOfWeekMatch) {
            const prefix = (dayOfWeekMatch[1] || '').trim().toLowerCase();
            const dayName = dayOfWeekMatch[2].toLowerCase();
            const dayIndex = daysOfWeek.indexOf(dayName);
            
            let currentDayIndex = now.getDay();
            let daysToAdd = (dayIndex + 7 - currentDayIndex) % 7;
            
            // If it's today and they say "next monday" or "on monday", push it to next week
            if (daysToAdd === 0 || prefix === 'next') {
                daysToAdd += 7;
            }
            
            targetDate.setDate(now.getDate() + daysToAdd);
            setToStartOfDay(targetDate);
            dateMatched = true;
            
            text = text.replace(dayOfWeekMatch[0], '');
            tempText = tempText.replace(dayOfWeekMatch[0].toLowerCase(), '');
        }

        // 4. Match Absolute Date: "on June 25" or "on 06/25" or "06-25" or "June 25th"
        // Let's support: "June 25", "25 June", "Jun 2", "06/25", "06-25"
        const monthNames = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
                            'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        
        const absoluteDateRegex = /\b(on\s+)?(\d{1,2}[\/\-]\d{1,2}([\/\-]\d{2,4})?)\b|\b(on\s+)?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\s+(\d{1,2})(st|nd|rd|th)?\b|\b(on\s+)?(\d{1,2})(st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/i;
        const absMatch = text.match(absoluteDateRegex);

        if (!dateMatched && absMatch) {
            const matchText = absMatch[0];
            let parsedDate = null;
            
            // Format 1: 06/25 or 06/25/2026
            if (absMatch[2]) {
                const parts = absMatch[2].split(/[\/\-]/);
                let m = parseInt(parts[0], 10) - 1;
                let d = parseInt(parts[1], 10);
                let y = parts[2] ? parseInt(parts[2], 10) : now.getFullYear();
                if (parts[2] && parts[2].length === 2) y += 2000;
                
                parsedDate = new Date(y, m, d);
            }
            // Format 2: June 25th
            else if (absMatch[5] && absMatch[6]) {
                const monthStr = absMatch[5].toLowerCase();
                const m = monthNames.indexOf(monthStr) % 12;
                const d = parseInt(absMatch[6], 10);
                parsedDate = new Date(now.getFullYear(), m, d);
            }
            // Format 3: 25th June
            else if (absMatch[9] && absMatch[11]) {
                const monthStr = absMatch[11].toLowerCase();
                const m = monthNames.indexOf(monthStr) % 12;
                const d = parseInt(absMatch[9], 10);
                parsedDate = new Date(now.getFullYear(), m, d);
            }

            if (parsedDate && !isNaN(parsedDate.getTime())) {
                targetDate = parsedDate;
                // If the date is in the past, assume next year
                if (targetDate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
                    targetDate.setFullYear(targetDate.getFullYear() + 1);
                }
                setToStartOfDay(targetDate);
                dateMatched = true;
                text = text.replace(matchText, '');
                tempText = tempText.replace(matchText.toLowerCase(), '');
            }
        }

        // 5. Match Time: "at 5:30 pm", "at 14:00", "at 5pm", "at 9 am", "at 10" (if date was matched)
        const timeRegex = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
        const timeMatch = text.match(timeRegex);
        
        if (timeMatch) {
            let isTime = false;
            let hrs = parseInt(timeMatch[1], 10);
            let mins = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
            let ampm = timeMatch[3] ? timeMatch[3].toLowerCase() : null;
            
            if (ampm || timeMatch[0].toLowerCase().startsWith('at') || timeMatch[2]) {
                isTime = true;
            }

            if (isTime) {
                if (ampm === 'pm' && hrs < 12) hrs += 12;
                if (ampm === 'am' && hrs === 12) hrs = 0;
                
                targetDate.setHours(hrs, mins, 0, 0);
                timeMatched = true;
                
                if (!dateMatched && targetDate < now) {
                    targetDate.setDate(targetDate.getDate() + 1);
                    dateMatched = true;
                }
                
                text = text.replace(timeMatch[0], '');
            }
        }

        if (dateMatched || timeMatched) {
            return {
                date: targetDate,
                cleanedText: text
            };
        }

        return null;
    }

    return {
        parse: parse
    };

})();
