import BookCard from './BookCard';

// Превращает запись UserBooks.books[] в Work DTO с одним выбранным изданием.
function toWork(book) {
  const edition = {
    bookId: book.bookId,
    title: book.title,
    authors: book.author ? book.author.split(', ').filter(Boolean) : [],
    cover: book.cover || '',
    publisher: book.editionMeta?.publisher || '',
    publishedDate: book.editionMeta?.publishedDate || '',
    language: book.editionMeta?.language || '',
    isbn: book.editionMeta?.isbn || '',
    pageCount: book.editionMeta?.pageCount || null,
  };

  return {
    workId: book.workId,
    title: book.title,
    authors: edition.authors,
    cover: book.cover || '',
    defaultEditionId: book.bookId,
    editions: [edition],
  };
}

function BookShelf({ books, onStatusChange, onDelete }) {
  return (
    <div className="books-grid">
      {books.map(book => (
        <BookCard
          key={book.workId || book.bookId}
          work={toWork(book)}
          currentStatus={book.status}
          onStatusChange={onStatusChange}
          onDelete={onDelete}
          isInCollection={true}
        />
      ))}
    </div>
  );
}

export default BookShelf;
