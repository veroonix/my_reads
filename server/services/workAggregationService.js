const crypto = require('crypto')

// Work — DTO произведения, Edition — конкретное издание Google Books (Volume).
// workId считается детерминированно по каноническому названию и основному автору,
// поэтому разные написания одного издания не создают отдельное произведение.

// Издательские пометки, которые не меняют произведение.
const TRAILING_QUALIFIER_RE = new RegExp(
    '(?:' +
    '\\s+роман\\s+в\\s+стихах' +
    '|\\s+(?:полное\\s+)?собрание\\s+сочинений' +
    '|\\s+(?:иллюстрированное|подарочное|адаптированное|сокращенное|полное)\\s+издание' +
    '|\\s+в\\s+\\d+\\s+томах' +
    '|\\s+\\d+\\s+(?:томах|том|тома|томов|книга|книги|часть|части)' +
    '|\\s+(?:роман|повесть|рассказ|рассказы|сборник|сборники|пьеса|поэма|сказка|сказки|книга|книги|том|тома|томов|томах|томе|часть|части|издание|издания|издании|перевод|перевода|переводы|иллюстрации|иллюстрация|серия|цикл|трилогия)(?:\\s+\\d+)?' +
    ')$',
    'u'
)

const PATRONYMIC_RE = /(?:ович|евич|ьевич|овна|евна|ична|инична)$/u

// Хвосты вида «Том II», «Том 1», «Том I-II», «Часть 1» не меняют произведение.
const VOLUME_SUFFIX_RE = /\s+(?:том|часть|книга)\s+(?:[ivxlcdm\d]+(?:\s+[ivxlcdm\d]+)*)$/iu

// Подзаголовки учебных, адаптированных и комментаторских изданий не меняют произведение.
const EDITION_SUBTITLE_RE = new RegExp(
    '(?:' +
    'методик|пособи|комментари|адаптац|адаптир|пересказ|перевод|иллюстрац|' +
    'учебн|обучени|язык|сокращен|анализ|сочинени|решебник|экзамен|тест|задани|' +
    // добавить:
    'автобиограф|autobiograph|' +
    'роман|novel|повесть|novella|' +
    'трилоги|trilogy|' +
    'полное\\s+собрание|complete\\s+works|' +
    'annotated|иллюстрир' +
    ')',
    'u'
)

// Префикс автора в названии: «Бронте Ш. Джейн Эйр» -> «Джейн Эйр».
const AUTHOR_PREFIX_RE = /^\p{L}[\p{L}'’.-]*\s+\p{L}\.\s*/u

// Явный шум: саммари, учебные пособия, сборники-пересказы и каталоги.
const NOISE_TITLE_RE = /(?:саммари|summary|указатель|хрестомати|адаптированн|адаптац|любимое чтение на английском|краткое содержание|пересказ|пособи)/u

function normalizeText(value = '') {
    return String(value)
        .normalize('NFKC')
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[ëéèê]/g, 'e')
        .replace(/[àáâä]/g, 'a')
        .replace(/[ìíîï]/g, 'i')
        .replace(/[òóôö]/g, 'o')
        .replace(/[ùúûü]/g, 'u')
        .replace(/ç/g, 'c')
        .replace(/ñ/g, 'n')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

const CYRILLIC_TO_LATIN = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
    и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
    с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
    щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    і: 'i', ї: 'i', є: 'e', ґ: 'g',
}

// Фамилия автора сравнивается в латинице, чтобы «Бронте» и «Bronte» были одним автором.
function transliterateCyrillic(value = '') {
    return String(value).replace(/[\u0400-\u04FF]/g, letter => (
        Object.prototype.hasOwnProperty.call(CYRILLIC_TO_LATIN, letter)
            ? CYRILLIC_TO_LATIN[letter]
            : letter
    ))
}

// Сводим распространённые варианты транслитерации
function normalizeTransliteration(value = '') {
    return String(value)
        .replace(/shch/g, 'sch')
        .replace(/kh/g, 'h')
        .replace(/ts/g, 'c')
        .replace(/([aou])j\b/g, '$1y')
        .replace(/([aou])i\b/g, '$1y')
        .replace(/([aou])y\b/g, '$1i')
        .replace(/([a-z])ey\b/g, '$1ei')
}

function buildTitleKey(canonicalTitle) {
    return normalizeTransliteration(transliterateCyrillic(canonicalTitle))
}

function hasCyrillic(value) {
    return /[\u0400-\u04FF]/u.test(value)
}

function hasLatin(value) {
    return /[a-z]/i.test(value)
}

function stripAuthorPrefix(value) {
    const cleaned = value.replace(AUTHOR_PREFIX_RE, '').trim()
    return cleaned.length >= 3 ? cleaned : value
}

function isNoiseTitle(value) {
    if (typeof value !== 'string') return true
    if (/[;；]/u.test(value)) return true
    return NOISE_TITLE_RE.test(normalizeText(value))
}

function stripAuthorParentheses(value) {
    return String(value || '').replace(/\([^)]*\)/g, ' ')
}

function readVolumeAuthors(volume) {
    const info = volume?.volumeInfo || {}
    if (!Array.isArray(info.authors)) return []

    return info.authors.filter(author => (
        typeof author === 'string' && normalizeText(stripAuthorParentheses(author))
    ))
}

// В двуязычном названии выбираем русскую часть, а внутри неё — основную часть до подзаголовка.
function selectTitleScript(value) {
    if (!hasCyrillic(value) || !hasLatin(value)) return value

    const slashParts = value
        .split(/\s*[\/|]\s*/)
        .map(part => part.trim())
        .filter(Boolean)

    const source = slashParts.find(part => hasCyrillic(part)) || value
    const segments = source
        .split(/\s*[.;:—–]\s*/)
        .map(segment => segment.trim())
        .filter(Boolean)

    return segments.find(segment => hasCyrillic(segment)) || source
}

// Если после основного названия идёт учебное/адаптированное дополнение, оставляем основу.
function dropEditionSubtitle(value) {
    const segments = value.split(/\s*[.:—–]\s*/).filter(Boolean)
    if (segments.length < 2) return value

    const hasEditionSubtitle = segments
        .slice(1)
        .some(segment => EDITION_SUBTITLE_RE.test(segment))

    return hasEditionSubtitle ? segments[0] : value
}

// Название без издательских уточнений в скобках и хвостов вида «роман», «сборник», «том 2».
function readCanonicalTitle(value) {
    if (typeof value !== 'string') return ''

    const withoutBrackets = value.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    const withoutAuthorPrefix = stripAuthorPrefix(withoutBrackets)

    // Сначала выбираем русскую часть двуязычного названия, затем убираем разделитель.
    const selectedScript = selectTitleScript(withoutAuthorPrefix)
    const primaryTitle = selectedScript.split(/\s+\/\s+/)[0] || selectedScript
    const withoutSubtitle = dropEditionSubtitle(primaryTitle)
    const normalized = normalizeText(withoutSubtitle)
    if (!normalized) return ''

    let result = normalized
    let previous = ''

    while (result && result !== previous) {
        previous = result
        result = result.replace(VOLUME_SUFFIX_RE, '').trim()
        result = result.replace(TRAILING_QUALIFIER_RE, '').trim()
    }

    return result || normalized
}

// Основной автор описывается только нормализованной фамилией.
// Инициал не используем: «Шарлотта» и «Charlotte» дают разные транслитерации.
function readAuthorIdentity(value) {
    const normalized = normalizeText(stripAuthorParentheses(value))
    if (!normalized) return { key: '', surname: '', initial: '' }

    const tokens = normalized.split(' ')
    if (tokens.length === 1) {
        const surnameKey = normalizeTransliteration(transliterateCyrillic(tokens[0]))
        return { key: surnameKey, surname: tokens[0], initial: '' }
    }

    const first = tokens[0]
    const last = tokens[tokens.length - 1]
    let surname
    let initial

    if (first.length <= 2 && last.length > 2) {
        surname = last
        initial = first[0]
    } else if (last.length <= 2 && first.length > 2) {
        surname = first
        initial = last[0]
    } else if (tokens.length >= 3 && PATRONYMIC_RE.test(last)) {
        surname = first
        initial = (tokens[1] || '')[0] || ''
    } else {
        surname = last
        initial = first[0]
    }

    const surnameKey = normalizeTransliteration(transliterateCyrillic(surname))
    return { key: surnameKey, surname, initial }
}

function buildVolumeIdentity(volume, authors = readVolumeAuthors(volume)) {
    const info = volume?.volumeInfo || {}
    const canonicalTitle = readCanonicalTitle(info.title)
    const titleKey = canonicalTitle
        ? buildTitleKey(canonicalTitle)
        : `id:${volume?.id || ''}`
    const primaryAuthor = readAuthorIdentity(authors[0] || '')

    return {
        titleKey,
        authorKey: primaryAuthor.key,
    }
}

function buildWorkId(workKey) {
    const digest = crypto.createHash('sha1').update(workKey).digest('hex')
    return `work_${digest}`
}

function normalizeCover(value) {
    if (typeof value !== 'string' || !value) return ''
    return value.replace(/^http:\/\//, 'https://')
}

function readPublishedYear(publishedDate) {
    if (typeof publishedDate !== 'string') return 0
    const match = publishedDate.match(/\d{4}/)
    return match ? Number(match[0]) : 0
}

function readIsbn(identifiers) {
    if (!Array.isArray(identifiers)) {
        return { isbn: '', isbn10: '', isbn13: '' }
    }

    const find = (type) => {
        const item = identifiers.find(identifier => identifier?.type === type)
        return typeof item?.identifier === 'string' ? item.identifier : ''
    }

    const isbn13 = find('ISBN_13')
    const isbn10 = find('ISBN_10')

    return {
        isbn: isbn13 || isbn10,
        isbn10,
        isbn13,
    }
}

function buildEdition(volume) {
    const info = volume?.volumeInfo || {}
    const isbn = readIsbn(info.industryIdentifiers)
    const pageCount = Number.isInteger(info.pageCount) && info.pageCount > 0
        ? info.pageCount
        : null

    return {
        bookId: volume.id,
        title: typeof info.title === 'string' ? info.title : '',
        authors: Array.isArray(info.authors) ? info.authors.filter(Boolean) : [],
        description: typeof info.description === 'string' ? info.description : '',
        publisher: typeof info.publisher === 'string' ? info.publisher : '',
        publishedDate: typeof info.publishedDate === 'string' ? info.publishedDate : '',
        language: typeof info.language === 'string' ? info.language : '',
        isbn: isbn.isbn,
        isbn10: isbn.isbn10,
        isbn13: isbn.isbn13,
        pageCount,
        cover: normalizeCover(info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail),
        averageRating: typeof info.averageRating === 'number' ? info.averageRating : null,
        ratingsCount: Number.isInteger(info.ratingsCount) ? info.ratingsCount : null,
    }
}

function countFilledFields(edition) {
    const fields = [
        edition.publisher,
        edition.publishedDate,
        edition.language,
        edition.isbn,
        edition.pageCount,
        edition.cover,
        edition.description,
    ]
    return fields.filter(value => value !== '' && value !== null && value !== undefined).length
}

// Прозрачное правило выбора издания по умолчанию:
// 1) есть обложка; 2) есть описание; 3) свежее издание; 4) больше заполненных полей.
function chooseDefaultEdition(editions) {
    return [...editions].sort((a, b) => {
        const coverDiff = Number(Boolean(b.cover)) - Number(Boolean(a.cover))
        if (coverDiff !== 0) return coverDiff

        const descriptionDiff = Number(Boolean(b.description)) - Number(Boolean(a.description))
        if (descriptionDiff !== 0) return descriptionDiff

        const yearDiff = readPublishedYear(b.publishedDate) - readPublishedYear(a.publishedDate)
        if (yearDiff !== 0) return yearDiff

        const completenessDiff = countFilledFields(b) - countFilledFields(a)
        if (completenessDiff !== 0) return completenessDiff

        return String(a.bookId).localeCompare(String(b.bookId))
    })[0]
}

function buildWork(editions) {
    if (!editions.length) return null

    const defaultEdition = chooseDefaultEdition(editions)

    return {
        workId: defaultEdition.workId,
        title: defaultEdition.title,
        authors: defaultEdition.authors,
        description: defaultEdition.description,
        cover: defaultEdition.cover,
        defaultEditionId: defaultEdition.bookId,
        googleRating: defaultEdition.averageRating,
        googleRatingsCount: defaultEdition.ratingsCount,
        editionsCount: editions.length,
        editions: editions.map(({ workId, ...edition }) => edition),
    }
}

// Группируем по каноническому названию, затем по фамилии автора.
// Книги без автора отфильтровываются ещё до группировки.
function groupEntriesByAuthor(entries) {
    const buckets = new Map()

    for (const entry of entries) {
        const key = entry.identity.authorKey || ''
        if (!buckets.has(key)) buckets.set(key, [])
        buckets.get(key).push(entry)
    }

    return buckets
}

function buildWorks(items = []) {
    const seenVolumes = new Set()
    const byTitle = new Map()

    for (const item of items) {
        if (!item?.id || seenVolumes.has(item.id)) continue
        seenVolumes.add(item.id)

        const authors = readVolumeAuthors(item)
        if (!authors.length) continue
        if (isNoiseTitle(item.volumeInfo?.title)) continue

        const edition = buildEdition(item)
        if (!edition.cover) continue

        const identity = buildVolumeIdentity(item, authors)
        if (!byTitle.has(identity.titleKey)) byTitle.set(identity.titleKey, [])
        byTitle.get(identity.titleKey).push({
            volume: item,
            identity,
            edition,
        })
    }

    const works = []

    for (const [titleKey, entries] of byTitle) {
        const authorBuckets = groupEntriesByAuthor(entries)

        for (const [authorKey, bucketEntries] of authorBuckets) {
            const workKey = `${titleKey}::${authorKey || 'unknown'}`
            const workId = buildWorkId(workKey)
            const editions = bucketEntries.map(entry => ({
                ...entry.edition,
                workId,
            }))

            const work = buildWork(editions)
            if (work) {
                works.push({
                    work,
                    volumeIds: bucketEntries.map(entry => entry.volume.id),
                })
            }
        }
    }

    return works
}

function aggregateVolumes(items = []) {
    return buildWorks(items)
        .map(group => group.work)
        .sort((a, b) => {
            const coverDiff = Number(Boolean(b.cover)) - Number(Boolean(a.cover))
            if (coverDiff !== 0) return coverDiff
            return b.editionsCount - a.editionsCount
        })
}

// Для карточки книги: берём запрошенный Volume и присоединяем связанные издания
// только из той группы, в которую попал сам запрошенный Volume.
function aggregateVolumeWithRelated(primaryVolume, relatedVolumes = []) {
    if (!primaryVolume?.id) return null

    const groups = buildWorks([primaryVolume, ...relatedVolumes])
    const match = groups.find(group => group.volumeIds.includes(primaryVolume.id))

    return match ? match.work : null
}

module.exports = {
    normalizeText,
    readCanonicalTitle,
    readAuthorIdentity,
    buildTitleKey,
    buildWorkId,
    buildEdition,
    chooseDefaultEdition,
    aggregateVolumes,
    aggregateVolumeWithRelated,
}
