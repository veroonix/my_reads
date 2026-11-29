const { readCanonicalTitle, buildTitleKey, normalizeText } = require('./workAggregationService')

function buildQueryKey(query) {
    return buildTitleKey(readCanonicalTitle(String(query || '').trim()))
}

function collectTitleKeys(work) {
    const titles = new Set()
    if (work?.title) titles.add(work.title)

    for (const edition of work?.editions || []) {
        if (edition.title) titles.add(edition.title)
    }

    return Array.from(titles)
        .map(title => buildTitleKey(readCanonicalTitle(title)))
        .filter(Boolean)
}

function scoreWork(work, queryKey, queryText) {
    let score = 0

    for (const titleKey of collectTitleKeys(work)) {
        if (titleKey === queryKey) {
            score = Math.max(score, 1000)
        } else if (titleKey.startsWith(`${queryKey} `) || queryKey.startsWith(`${titleKey} `)) {
            score = Math.max(score, 700)
        } else if (titleKey.includes(queryKey)) {
            score = Math.max(score, 400)
        }
    }

    if (score < 300) {
        const authorText = normalizeText((work?.authors || []).join(' '))
        if (authorText && (authorText === queryText || authorText.includes(queryText))) {
            score = 300
        }
    }

    return score
}

// Самое точное совпадение по названию поднимаем наверх, остальные — как похожие.
function rankWorks(works = [], query = '') {
    const queryKey = buildQueryKey(query)
    if (!queryKey) return works

    const queryText = normalizeText(query)

    return works
        .map((work, index) => ({
            work,
            index,
            score: scoreWork(work, queryKey, queryText),
        }))
        .sort((a, b) => (
            b.score - a.score
            || (b.work.editionsCount || 0) - (a.work.editionsCount || 0)
            || a.index - b.index
        ))
        .map(item => item.work)
}

module.exports = {
    buildQueryKey,
    rankWorks,
}
