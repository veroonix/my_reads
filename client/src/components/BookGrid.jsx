import BookCard from "./BookCard";

function BookGrid({ books, onStatusChange }) {
  return (
    <div className="books-grid">
      {books.map((work) => (
        <BookCard
          key={work.workId || work._id}
          work={work}
          currentStatus={work.status}
          onStatusChange={onStatusChange}
        />
      ))}
    </div>
  );
}

export default BookGrid;
