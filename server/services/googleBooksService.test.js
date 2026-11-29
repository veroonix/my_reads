const test = require('node:test')
const assert = require('node:assert/strict')
const {
    buildSearchQuery,
    buildSearchQueries,
    buildSearchParams,
    buildSearchUrl,
} = require('./googleBooksService')

test('обычный запрос ищет название, а числовое — только название', () => {
    assert.equal(
        buildSearchQuery('Война и мир'),
        'intitle:"Война и мир" OR inauthor:"Война и мир"'
    )
    assert.equal(buildSearchQuery('  1984  '), 'intitle:"1984"')
})

test('для кириллицы есть запасной запрос только по названию', () => {
    assert.deepEqual(buildSearchQueries('Война и мир'), [
        'intitle:"Война и мир" OR inauthor:"Война и мир"',
        'intitle:"Война и мир"',
    ])
    assert.deepEqual(buildSearchQueries('1984'), ['intitle:"1984"'])
})

test('явные операторы не переписываются', () => {
    assert.equal(buildSearchQuery('intitle:"1984"'), 'intitle:"1984"')
    assert.equal(buildSearchQuery(' inauthor:Оруэлл '), 'inauthor:Оруэлл')
    assert.equal(
        buildSearchQuery('intitle:"Война и мир" inauthor:"Толстой"'),
        'intitle:"Война и мир" inauthor:"Толстой"'
    )
    assert.deepEqual(buildSearchQueries('intitle:"1984"'), ['intitle:"1984"'])
})

test('кавычки в названии экранируются', () => {
    assert.equal(
        buildSearchQuery('Книга "Тест"'),
        'intitle:"Книга \\"Тест\\"" OR inauthor:"Книга \\"Тест\\""'
    )
})

test('URLSearchParams кодирует кириллицу, пробелы и амперсанд', () => {
    const query = 'Гордость & предубеждение'
    const params = buildSearchParams(query)

    assert.equal(params.get('q'), `intitle:"${query}" OR inauthor:"${query}"`)
    assert.equal(params.get('printType'), 'books')
    assert.equal(params.get('maxResults'), '40')

    const url = new URL(buildSearchUrl(query))
    assert.equal(url.searchParams.get('q'), params.get('q'))
    assert.ok(url.search.includes('%26'), 'амперсанд должен быть закодирован')
    assert.ok(url.search.includes('%D0%93'), 'кириллица должна быть закодирована')
})

test('maxResults ограничивается сорока результатами', () => {
    assert.equal(buildSearchParams('1984', { maxResults: 100 }).get('maxResults'), '40')
    assert.equal(buildSearchParams('1984', { maxResults: 20 }).get('maxResults'), '20')
})
