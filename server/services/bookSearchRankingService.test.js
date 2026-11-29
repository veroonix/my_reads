const test = require('node:test')
const assert = require('node:assert/strict')
const { rankWorks, buildQueryKey } = require('./bookSearchRankingService')

function work(title, { editionsCount = 1, authors = ['Автор Тестов'], editions = [] } = {}) {
    return {
        title,
        authors,
        editionsCount,
        editions: editions.length ? editions : [{ title }],
    }
}

test('точное название стоит первым даже при меньшем числе изданий', () => {
    const works = [
        work('1984. Скотный двор', { editionsCount: 10 }),
        work('1984', { editionsCount: 1 }),
        work('Скотный двор', { editionsCount: 6 }),
    ]

    const ranked = rankWorks(works, '1984')

    assert.equal(ranked[0].title, '1984')
    assert.equal(ranked[0].editionsCount, 1)
})

test('точное название «Война и мир» стоит первым', () => {
    const works = [
        work('Война и мир и другие произведения', { editionsCount: 12 }),
        work('Война и мир', { editionsCount: 2 }),
        work('Мир и война', { editionsCount: 1 }),
    ]

    const ranked = rankWorks(works, 'Война и мир')

    assert.equal(ranked[0].title, 'Война и мир')
})

test('при равном совпадении выше произведение с большим числом изданий', () => {
    const works = [
        work('Джейн Эйр', { editionsCount: 2 }),
        work('Джейн Эйр', { editionsCount: 8 }),
    ]

    const ranked = rankWorks(works, 'Джейн Эйр')

    assert.equal(ranked[0].editionsCount, 8)
})

test('поиск по автору поднимает его книги', () => {
    const works = [
        work('Случайная книга', { authors: ['Другой Автор'] }),
        work('Война и мир', { authors: ['Лев Толстой'] }),
    ]

    const ranked = rankWorks(works, 'Толстой')

    assert.equal(ranked[0].title, 'Война и мир')
})

test('ключ запроса не зависит от регистра и лишних пробелов', () => {
    assert.equal(buildQueryKey('  Война и мир  '), buildQueryKey('война и мир'))
})
