
import { useEffect, useState } from 'react';
import { verifyTelegramUser } from './telegram-auth';
import { supabase } from './lib/supabase';
import {
  BookOpen, Search, Plus, Bookmark, UserRound, Heart,
  MessageCircle, ShieldCheck, Bell, MoreHorizontal, X,
  Send, Sparkles, ImagePlus, Trash2, Pencil, Save
} from 'lucide-react';

type Post = {
  id: number;
  text: string;
  author: string;
  category: string;
  likes: number;
  comments: number;
  liked?: boolean;
  image?: string;
};

type Profile = {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  role: string;
  display_name: string | null;
  bio: string | null;
};

const seed: Post[] = [
  {
    id: 1,
    text: 'Иногда самые важные слова живут не на страницах, а в тишине между ними.',
    author: 'Лейла',
    category: 'Мысли',
    likes: 128,
    comments: 14
  },
  {
    id: 2,
    text: 'И у каждого сердца есть свой язык, на котором оно разговаривает с миром.',
    author: 'Марьям',
    category: 'Поэзия',
    likes: 96,
    comments: 8
  },
  {
    id: 3,
    text: 'Береги в себе свет — даже в те дни, когда вокруг пасмурно.',
    author: 'Амина',
    category: 'Цитаты',
    likes: 74,
    comments: 11
  }
];

type Tab = 'Лента' | 'Поиск' | 'Создать' | 'Подборки' | 'Профиль' | 'Админ';

export default function App() {
  const [tab, setTab] = useState<Tab>('Лента');
  const [posts, setPosts] = useState<Post[]>(seed);
  const [cat, setCat] = useState('Все');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [name, setName] = useState('');
  const [telegramName, setTelegramName] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);

  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');

  const [notice, setNotice] = useState(true);
  const [photo, setPhoto] = useState<string | undefined>();

  // Авторизация и загрузка профиля
  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      setProfileLoading(true);
      setProfileError('');

      try {
        const telegram = window.Telegram?.WebApp;
        const client = supabase;

        if (!client) {
          throw new Error('Supabase не подключён.');
        }

        const telegramUser = telegram?.initDataUnsafe?.user;

        if (telegramUser) {
          const displayName = telegramUser.username
            ? `@${telegramUser.username}`
            : [telegramUser.first_name, telegramUser.last_name]
                .filter(Boolean)
                .join(' ');

          if (displayName && !cancelled) {
            setTelegramName(displayName);
          }
        }

        if (!telegram?.initData) {
          throw new Error(
            'Открой приложение через кнопку бота в Telegram.'
          );
        }

        await verifyTelegramUser();

        if (cancelled) return;

        const { data: authData, error: authError } =
          await client.auth.getUser();

        if (authError || !authData.user) {
          throw new Error(
            authError?.message || 'Пользователь Supabase не найден.'
          );
        }

        const { data, error } = await client
          .from('profiles')
          .select(
            'id, username, first_name, last_name, avatar_url, role, display_name, bio'
          )
          .eq('id', authData.user.id)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          throw new Error(
            `Ошибка загрузки профиля: ${error.message}`
          );
        }

        if (!data) {
          throw new Error('Профиль не найден в базе данных.');
        }

        setProfile(data as Profile);

        const displayName =
          data.display_name ||
          (data.username
            ? `@${data.username}`
            : [data.first_name, data.last_name]
                .filter(Boolean)
                .join(' '));

        if (displayName) {
          setTelegramName(displayName);
        }

        console.log('ПРОФИЛЬ УСПЕШНО ЗАГРУЖЕН');

      } catch (error) {
        const message = error instanceof Error
          ? error.message
          : String(error);

        if (!cancelled) {
          setProfileError(message);
        }

        console.error('ОШИБКА ПРОФИЛЯ:', error);

      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  // Начало редактирования профиля
  const startEditing = () => {
    if (!profile) return;

    const currentName =
      profile.display_name ||
      [profile.first_name, profile.last_name]
        .filter(Boolean)
        .join(' ');

    setEditDisplayName(currentName);
    setEditBio(profile.bio ?? '');
    setProfileSaveError('');
    setProfileSaveSuccess('');
    setIsEditing(true);
  };

  // Сохранение изменений в Supabase
  const saveProfile = async () => {
    const client = supabase;

    if (!client || !profile) {
      setProfileSaveError('Не удалось подключиться к профилю.');
      return;
    }

    if (!editDisplayName.trim()) {
      setProfileSaveError('Укажи отображаемое имя.');
      return;
    }

    setProfileSaving(true);
    setProfileSaveError('');
    setProfileSaveSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Профиль не принадлежит текущему пользователю.');
      }

      const { data, error } = await client
        .from('profiles')
        .update({
          display_name: editDisplayName.trim(),
          bio: editBio.trim() || null
        })
        .eq('id', profile.id)
        .select(
          'id, username, first_name, last_name, avatar_url, role, display_name, bio'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      setProfile(data as Profile);
      setTelegramName(editDisplayName.trim());
      setIsEditing(false);
      setProfileSaveSuccess('Изменения успешно сохранены!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setProfileSaveError(message);
      console.error('ОШИБКА СОХРАНЕНИЯ ПРОФИЛЯ:', error);

    } finally {
      setProfileSaving(false);
    }
  };

  const shown = posts.filter(
    p =>
      (cat === 'Все' || p.category === cat) &&
      (tab !== 'Поиск' ||
        (p.text + p.author).toLowerCase().includes(query.toLowerCase()))
  );

  const like = (id: number) => {
    setPosts((ps: Post[]) =>
      ps.map((p: Post) =>
        p.id === id
          ? {
              ...p,
              liked: !p.liked,
              likes: p.likes + (p.liked ? -1 : 1)
            }
          : p
      )
    );
  };

  const choosePhoto = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    setPhoto(URL.createObjectURL(file));
  };

  const publish = () => {
    if (!draft.trim()) return;

    setPosts([
      {
        id: Date.now(),
        text: draft.trim(),
        author: name.trim() || telegramName || 'Вы',
        category: 'Мысли',
        likes: 0,
        comments: 0,
        image: photo
      },
      ...posts
    ]);

    setDraft('');
    setName('');
    setPhoto(undefined);
    setTab('Лента');
  };

  return (
    <div className="shell">
      <header>
        <div className="brand">
          <span className="mark"><BookOpen /></span>
          <div>
            <b>Тусбихун аля хайр</b>
            <small>пространство слов и смыслов</small>
          </div>
        </div>
        <button className="bare"><Bell /></button>
      </header>

      <main>
        {notice && (
          <div className="notice">
            <Sparkles size={16} />
            Место, где мысли обретают форму.
            <button onClick={() => setNotice(false)}>
              <X size={15} />
            </button>
          </div>
        )}

        {tab === 'Лента' && (
          <>
            <section className="hero">
              <small>ЛИТЕРАТУРНОЕ СООБЩЕСТВО</small>
              <h1>Слова, которые<br /><i>остаются.</i></h1>
              <p>Читай, сохраняй и делись тем, что трогает душу.</p>
            </section>

            <div className="heading">
              <div>
                <small>СЕГОДНЯ В СООБЩЕСТВЕ</small>
                <h2>Лента</h2>
              </div>
              <button className="outline" onClick={() => setTab('Создать')}>
                <Plus size={15} /> Написать
              </button>
            </div>
          </>
        )}

        {tab === 'Поиск' && (
          <>
            <div className="heading">
              <div>
                <small>НАЙТИ СВОЁ</small>
                <h2>Поиск</h2>
              </div>
            </div>

            <div className="search">
              <Search />
              <input
                placeholder="Автор, книга или слова..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>
          </>
        )}

        {(tab === 'Лента' || tab === 'Поиск') && (
          <>
            <div className="chips">
              {[
                'Все', 'Поэзия', 'Проза', 'Цитаты',
                'Мысли', 'Любовь', 'Философия', 'Литература'
              ].map(c => (
                <button
                  className={cat === c ? 'chip active' : 'chip'}
                  onClick={() => setCat(c)}
                  key={c}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="feed">
              {shown.map(p => (
                <article className="post" key={p.id}>
                  <div className="posttop">
                    <span className="avatar">{p.author[0]}</span>
                    <div>
                      <b>{p.author}</b>
                      <small>Литературный дневник</small>
                    </div>
                    <MoreHorizontal className="more" />
                  </div>

                  {p.image && (
                    <img
                      className="postimage"
                      src={p.image}
                      alt="Фото публикации"
                    />
                  )}

                  <div className="copy">{p.text}</div>

                  <div className="meta">
                    <span>{p.category}</span>
                    <span>Недавно</span>
                  </div>

                  <div className="actions">
                    <button
                      className={p.liked ? 'liked' : ''}
                      onClick={() => like(p.id)}
                    >
                      <Heart size={17} />{p.likes}
                    </button>
                    <button>
                      <MessageCircle size={17} />{p.comments}
                    </button>
                    <button className="save">
                      <Bookmark size={17} />Сохранить
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === 'Создать' && (
          <section className="panel">
            <small>ТВОИ СЛОВА</small>
            <h2>Новая публикация</h2>

            <label>
              Имя или псевдоним
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Как к тебе обращаться?"
              />
            </label>

            <label>
              Текст публикации
              <textarea
                rows={7}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="Напиши стихотворение, мысль или цитату..."
              />
            </label>

            <div className="uploadarea">
              <label className="uploadbutton">
                <ImagePlus size={18} /> Добавить фотографию
                <input
                  className="fileinput"
                  type="file"
                  accept="image/*"
                  onChange={e => choosePhoto(e.target.files?.[0])}
                />
              </label>

              {photo && (
                <div className="previewwrap">
                  <img src={photo} alt="Предпросмотр фотографии" />
                  <button
                    className="removephoto"
                    onClick={() => {
                      URL.revokeObjectURL(photo);
                      setPhoto(undefined);
                    }}
                    aria-label="Удалить фото"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              <p className="hint">
                Сейчас фотография публикации показывается только в предварительном просмотре.
              </p>
            </div>

            <button
              className="primary"
              disabled={!draft.trim()}
              onClick={publish}
            >
              <Send size={16} /> Опубликовать в демо-ленте
            </button>

            <p className="hint">
              Демонстрационный режим: публикации пока не сохраняются в базе.
            </p>
          </section>
        )}

        {tab === 'Подборки' && (
          <section className="panel">
            <small>СОХРАНЯЙ ВАЖНОЕ</small>
            <h2>Твои подборки</h2>
            <div className="empty">
              <Bookmark />
              <b>Твои коллекции появятся здесь</b>
              <p>Собирай любимые строки, стихи и мысли.</p>
            </div>
          </section>
        )}

        {tab === 'Профиль' && (
          <section className="panel center">
            <small>ТВОЁ ПРОСТРАНСТВО</small>

            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Фото профиля"
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  margin: '20px auto'
                }}
              />
            ) : (
              <div className="profilemark">ت</div>
            )}

            {!isEditing ? (
              <>
                <h2>
                  {profile?.display_name ||
                    [profile?.first_name, profile?.last_name]
                      .filter(Boolean)
                      .join(' ') ||
                    'Мой профиль'}
                </h2>

                <p>
                  {profile?.username
                    ? `@${profile.username}`
                    : telegramName || 'Имя пока не получено'}
                </p>

                {profile?.bio && (
                  <p>{profile.bio}</p>
                )}

                {profile && (
                  <>
                    <p>Роль: {profile.role}</p>

                    <button
                      className="primary"
                      onClick={startEditing}
                    >
                      <Pencil size={16} /> Редактировать профиль
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <h2>Редактирование профиля</h2>

                <label>
                  Отображаемое имя
                  <input
                    value={editDisplayName}
                    onChange={e => setEditDisplayName(e.target.value)}
                    placeholder="Твоё имя или псевдоним"
                    maxLength={60}
                  />
                </label>

                <label>
                  О себе
                  <textarea
                    rows={4}
                    value={editBio}
                    onChange={e => setEditBio(e.target.value)}
                    placeholder="Расскажи немного о себе..."
                    maxLength={300}
                  />
                </label>

                <p className="hint">
                  {editBio.length}/300 символов
                </p>

                <button
                  className="primary"
                  disabled={profileSaving || !editDisplayName.trim()}
                  onClick={saveProfile}
                >
                  <Save size={16} />
                  {profileSaving ? 'Сохраняем...' : 'Сохранить'}
                </button>

                <button
                  className="outline"
                  disabled={profileSaving}
                  onClick={() => {
                    setIsEditing(false);
                    setProfileSaveError('');
                  }}
                >
                  Отмена
                </button>

                {profileSaveError && (
                  <p style={{ color: '#b42318' }}>
                    {profileSaveError}
                  </p>
                )}
              </>
            )}

            {profileSaveSuccess && (
              <p style={{ color: 'green' }}>
                {profileSaveSuccess}
              </p>
            )}

            {profileLoading && (
              <p>Загружаем профиль...</p>
            )}

            {profileError && (
              <div
                style={{
                  color: '#b42318',
                  padding: '12px',
                  overflowWrap: 'anywhere'
                }}
              >
                <b>Ошибка загрузки профиля</b>
                <p>{profileError}</p>
              </div>
            )}

            <p>Рады видеть тебя в Тусбихун аля хайр!</p>
          </section>
        )}

        {tab === 'Админ' && (
          <section className="panel">
            <small>УПРАВЛЕНИЕ СООБЩЕСТВОМ</small>
            <h2><ShieldCheck /> Панель администратора</h2>
            <div className="warning">
              <b>Демонстрационный экран</b>
              <p>
                SUPER_ADMIN ещё не активирован. Реальные права назначаются сервером после проверки Telegram initData и Telegram ID.
              </p>
            </div>
          </section>
        )}
      </main>

      <nav>
        {([
          { t: 'Лента' as Tab, I: BookOpen },
          { t: 'Поиск' as Tab, I: Search },
          { t: 'Создать' as Tab, I: Plus },
          { t: 'Подборки' as Tab, I: Bookmark },
          { t: 'Профиль' as Tab, I: UserRound }
        ]).map(({ t, I }) => (
          <button
            className={tab === t ? 'selected' : ''}
            key={t}
            onClick={() => setTab(t)}
          >
            <I size={19} />
            <span>{t}</span>
          </button>
        ))}
      </nav>

      <button
        className="admin"
        title="Демо-панель"
        onClick={() => setTab('Админ')}
      >
        <ShieldCheck size={17} />
      </button>

      <footer>ТУСБИХУН АЛЯ ХАЙР · ПРОТОТИП 0.2</footer>
    </div>
  );
}
