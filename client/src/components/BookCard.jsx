import { Link } from 'react-router-dom';
import DropdownMenu from "./DropdownMenu";

function readYear(publishedDate = '') {
  const match = String(publishedDate).match(/\d{4}/);
  return match ? match[0] : '';
}

function getDefaultEdition(work) {
  const editions = work.editions || [];
  return editions.find(edition => edition.bookId === work.defaultEditionId) || editions[0] || null;
}

function BookCard({ work, currentStatus, onStatusChange, onDelete, isInCollection = false }) {
  const edition = getDefaultEdition(work);
  const bookId = edition?.bookId || '';
  const title = edition?.title || work.title || 'Без названия';
  const authors = edition?.authors?.length ? edition.authors : (work.authors || []);
  const cover = edition?.cover || work.cover || '';
  const year = readYear(edition?.publishedDate);
  const publisher = edition?.publisher || '';
  const editionLabel = [publisher, year].filter(Boolean).join(' · ');
  const googleRating = edition ? edition.averageRating : work.googleRating;
  const googleRatingsCount = edition ? edition.ratingsCount : work.googleRatingsCount;
  const editionsCount = work.editions?.length || 0;

  const statusOptions = [
    { value: 'planned', label: 'Запланировано' },
    { value: 'reading', label: 'Читаю' },
    { value: 'finished', label: 'Прочитано' },
    { value: 'favourites', label: 'Избранное' }
  ];

  const handleChange = (e) => {
    if (!e.target.value) return;
    onStatusChange(work.workId || bookId, e.target.value);
  };

  const handleDelete = () => {
    if (window.confirm("Вы уверены, что хотите удалить книгу из коллекции?")) {
      onDelete(work.workId || bookId);
    }
  };

  return (
    <div className="book-card">
      {isInCollection && (
        <div className="card-header">
          <DropdownMenu
            trigger={<span className="menu-dots">⋮</span>}
          >
            <button
              className="menu-item delete"
              onClick={handleDelete}
            >
              Удалить
            </button>
          </DropdownMenu>
        </div>
      )}

      <Link to={`/books/${bookId}`} className="book-card-content">
        <div className="book-cover">
          {cover ? (
            <img src={cover} alt={title} />
          ) : (
            <div className="no-cover">Обложка отсутствует</div>
          )}
        </div>

        <div className="book-details">
          <h3 className="book-title">{title}</h3>
          <p className="book-authors">
            {authors.join(", ")}
          </p>
          {editionLabel && <p className="book-edition">{editionLabel}</p>}
          {editionsCount > 1 && (
            <p className="book-editions-count">Изданий: {editionsCount}</p>
          )}
          <p className="book-rating">
            {googleRating
              ? `Google ★ ${googleRating}/5${googleRatingsCount ? ` (${googleRatingsCount})` : ''}`
              : ""}
          </p>
        </div>
      </Link>

      <div className="status-control">
        <select
          value={currentStatus || ''}
          onChange={handleChange}
          className="status-select"
        >
          <option value="">Выберите статус</option>
          {statusOptions.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default BookCard;
