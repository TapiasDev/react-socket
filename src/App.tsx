/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import { socket } from './lib/socket';
import { createItem, deleteItem, fetchItems, updateItem } from './lib/api';
import type { Item } from './lib/api';
import './app.css';

export default function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const total = items.length;
  const doneCount = useMemo(() => items.filter((i) => i.done).length, [items]);

  // carga inicial
  useEffect(() => {
    (async () => {
      try {
        console.log('Entra por los items');
        const data = await fetchItems();
        console.log({ data });
        setItems(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // realtime
  useEffect(() => {
    const onCreated = (item: any) => {
      // backend manda {id, title, done...}
      setItems((prev) => [normalize(item), ...prev]);
    };

    const onUpdated = (item: any) => {
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? normalize(item) : x)),
      );
    };

    const onDeleted = (payload: any) => {
      setItems((prev) => prev.filter((x) => x.id !== payload.id));
    };

    socket.on('connect', () => console.log('🟢 socket connected', socket.id));
    socket.on('disconnect', () => console.log('🔴 socket disconnected'));

    socket.on('items:created', onCreated);
    socket.on('items:updated', onUpdated);
    socket.on('items:deleted', onDeleted);

    return () => {
      socket.off('items:created', onCreated);
      socket.off('items:updated', onUpdated);
      socket.off('items:deleted', onDeleted);
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    // Puedes confiar en el realtime (que te lo agregue), o hacer "optimistic UI".
    // Aquí lo hacemos simple: llamamos REST y limpiamos input. El realtime también llegará.
    await createItem(trimmed);
    setTitle('');
  }

  async function toggleDone(item: Item) {
    await updateItem(item.id, { done: !item.done });
  }

  async function handleDelete(id: string) {
    await deleteItem(id);
  }

  return (
    <div className='container'>
      <header className='header'>
        <div>
          <h1>Realtime by Tapias</h1>
          <p className='muted'>
            {loading ? 'Cargando...' : `${doneCount}/${total} completadas`} ·
            REST + Socket.IO
          </p>
        </div>
        <div className='status'>
          <span className={`dot ${socket.connected ? 'on' : 'off'}`} />
          <span className='muted'>
            {socket.connected ? 'Online' : 'Offline'}
          </span>
        </div>
      </header>

      <form className='form' onSubmit={handleCreate}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder='Escribe un item y Enter...'
        />
        <button type='submit'>Crear</button>
      </form>

      <ul className='list'>
        {items.map((item) => (
          <li className='row' key={item.id}>
            <button
              className='check'
              onClick={() => toggleDone(item)}
              title='Toggle done'
            >
              {item.done ? '✅' : '⬜'}
            </button>

            <span className={`title ${item.done ? 'done' : ''}`}>
              {item.title}
            </span>

            <button
              className='del'
              onClick={() => handleDelete(item.id)}
              title='Eliminar'
            >
              🗑️
            </button>
          </li>
        ))}
      </ul>

      {!loading && items.length === 0 && (
        <div className='empty muted'>
          No hay items todavía. Crea el primero 😉
        </div>
      )}
    </div>
  );
}

// Normaliza por si tu backend manda _id o id (por seguridad)
function normalize(raw: any): Item {
  return {
    id: raw.id ?? raw._id,
    title: raw.title,
    done: raw.done,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
