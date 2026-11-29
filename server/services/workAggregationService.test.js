const test = require('node:test')
const assert = require('node:assert/strict')
const {
    readCanonicalTitle,
    readAuthorIdentity,
    aggregateVolumes,
} = require('./workAggregationService')

function volume(id, title, authors = [], { cover = true } = {}) {
    const volumeInfo = {
        title,
        authors,
        publisher: 'Тест',
        publishedDate: '2020',
        language: 'ru',
    }

    if (cover) {
        volumeInfo.imageLinks = {
            thumbnail: `https://example.com/covers/${id}.jpg`,
        }
    }

    return { id, volumeInfo }
}

test('каноническое название убирает издательские пометки', () => {
    assert.equal(readCanonicalTitle('Грозовой перевал. Роман'), 'грозовой перевал')
    assert.equal(readCanonicalTitle('Грозовой перевал (сборник)'), 'грозовой перевал')
    assert.equal(readCanonicalTitle('Грозовой перевал. Иллюстрированное издание'), 'грозовой перевал')
    assert.equal(readCanonicalTitle('Война и мир. Том 2'), 'война и мир')
    assert.equal(readCanonicalTitle('Война и мир. Том II'), 'война и мир')
    assert.equal(readCanonicalTitle('Война и мир, Том 1'), 'война и мир')
    assert.equal(readCanonicalTitle('Война и мир. Том I-II'), 'война и мир')
    assert.equal(readCanonicalTitle('Война и мир. Часть 1'), 'война и мир')
    assert.equal(readCanonicalTitle('Бронте Ш. Джейн Эйр'), 'джейн эйр')
})

test('двуязычное название не зависит от порядка частей', () => {
    assert.equal(readCanonicalTitle('Jane Eyre / Джейн Эйр'), 'джейн эйр')
    assert.equal(readCanonicalTitle('Джейн Эйр / Jane Eyre'), 'джейн эйр')
    assert.equal(
        readCanonicalTitle('Jane Eyre. An Autobiography / Джейн Эйр. Автобиография'),
        'джейн эйр'
    )
})

test('варианты автора сводятся к фамилии', () => {
    assert.equal(readAuthorIdentity('Эмили Бронте').key, 'bronte')
    assert.equal(readAuthorIdentity('Бронте Э.').key, 'bronte')
    assert.equal(readAuthorIdentity('Emily Bronte').key, 'bronte')
    assert.equal(readAuthorIdentity('Шарлотта Бронте').key, 'bronte')
    assert.equal(readAuthorIdentity('Charlotte Bronte').key, 'bronte')

    const tolstoyFull = readAuthorIdentity('Лев Толстой (граф)')
    const tolstoyShort = readAuthorIdentity('Толстой Л. (граф)')
    assert.equal(tolstoyFull.surname, 'толстой')
    assert.equal(tolstoyFull.key, tolstoyShort.key)
})

test('разные издания одного произведения группируются в один Work', () => {
    const works = aggregateVolumes([
        volume('a', 'Грозовой перевал', ['Эмили Бронте']),
        volume('b', 'Грозовой перевал. Роман', ['Бронте Э.']),
        volume('c', 'Wuthering Heights. Грозовой перевал', ['Emily Bronte']),
        volume('d', 'Grozovoj Pereval', ['Emily Bronte']),
    ])

    assert.equal(works.length, 1)
    assert.equal(works[0].editions.length, 4)
    assert.match(works[0].workId, /^work_[a-f0-9]{40}$/)
})

test('тома и титулы автора не разбивают произведение', () => {
    const works = aggregateVolumes([
        volume('a', 'Война и мир', ['Лев Толстой']),
        volume('b', 'Война и мир. Том II', ['Толстой Л. (граф)']),
        volume('c', 'Война и мир, Том 1', ['Лев Толстой (граф)']),
    ])

    assert.equal(works.length, 1)
    assert.equal(works[0].editions.length, 3)
})

test('книги без автора отфильтровываются', () => {
    const works = aggregateVolumes([
        volume('a', 'Грозовой перевал', ['Эмили Бронте']),
        volume('b', 'Грозовой перевал (сборник)'),
    ])

    assert.equal(works.length, 1)
    assert.equal(works[0].editions.length, 1)
    assert.equal(works[0].editions[0].bookId, 'a')
})

test('издания без обложки не выводятся', () => {
    const works = aggregateVolumes([
        volume('with-cover', 'Грозовой перевал', ['Эмили Бронте']),
        volume('without-cover', 'Грозовой перевал', ['Эмили Бронте'], { cover: false }),
        volume('only-no-cover-1', 'Книга без обложки', ['Иван Петров'], { cover: false }),
        volume('only-no-cover-2', 'Книга без обложки', ['Петров И.'], { cover: false }),
    ])

    assert.equal(works.length, 1)
    assert.deepEqual(works[0].editions.map(edition => edition.bookId), ['with-cover'])
    assert.ok(works[0].editions.every(edition => edition.cover))
})

test('большой набор данных: фильтрация, группировка и сортировка', () => {
    const items = []
    const totalWorks = 50
    const totalItems = 2000
    let expectedEditions = 0

    for (let index = 0; index < totalItems; index += 1) {
        const workIndex = index % totalWorks
        const hasCover = index % 4 !== 0
        if (hasCover) expectedEditions += 1

        items.push(volume(
            `volume-${index}`,
            `Книга номер ${workIndex}`,
            [`Петров${workIndex}`],
            { cover: hasCover }
        ))
    }

    const works = aggregateVolumes(items)

    assert.equal(works.length, totalWorks)
    assert.equal(
        works.reduce((sum, work) => sum + work.editionsCount, 0),
        expectedEditions
    )

    for (const work of works) {
        assert.equal(work.editionsCount, work.editions.length)
        assert.ok(work.editions.length > 0)
        assert.ok(work.editions.every(edition => edition.cover))
        assert.ok(work.editions.every(edition => edition.publisher === 'Тест'))
    }

    for (let index = 1; index < works.length; index += 1) {
        assert.ok(works[index - 1].editionsCount >= works[index].editionsCount)
    }
})

test('саммари, пособия и сборники-пересказы отфильтровываются', () => {
    const works = aggregateVolumes([
        volume('clean', 'Джейн Эйр', ['Шарлотта Бронте']),
        volume('semicolon', 'Джейн Эйр ; Учитель', ['Шарлотта Бронте']),
        volume('summary-ru', 'Саммари книги «Джейн Эйр»', ['Коллектив авторов']),
        volume('summary-en', 'Summary: Jane Eyre', ['Коллектив авторов']),
        volume('index', 'Указатель произведений', ['Коллектив авторов']),
        volume('reader', 'Хрестоматия по литературе', ['Коллектив авторов']),
        volume('adapted', 'Джейн Эйр. Адаптированное издание', ['Шарлотта Бронте']),
        volume('english-reading', 'Любимое чтение на английском: Джейн Эйр', ['Шарлотта Бронте']),
    ])

    assert.equal(works.length, 1)
    assert.equal(works[0].title, 'Джейн Эйр')
})

test('выдача сортируется по убыванию количества изданий', () => {
    const works = aggregateVolumes([
        volume('one', 'Книга с одним изданием', ['Смирнов П.']),
        volume('two-a', 'Книга с двумя изданиями', ['Иван Петров']),
        volume('two-b', 'Книга с двумя изданиями', ['Петров И.']),
        volume('three-a', 'Книга с тремя изданиями', ['Антон Сидоров']),
        volume('three-b', 'Книга с тремя изданиями', ['Сидоров А.']),
        volume('three-c', 'Книга с тремя изданиями', ['Антон Сидоров']),
    ])

    assert.deepEqual(works.map(work => work.editionsCount), [3, 2, 1])
})

test('одинаковое название у разных авторов остаётся разными произведениями', () => {
    const works = aggregateVolumes([
        volume('a', 'Грозовой перевал', ['Эмили Бронте']),
        volume('b', 'Грозовой перевал', ['Лев Толстой']),
    ])

    assert.equal(works.length, 2)
})
