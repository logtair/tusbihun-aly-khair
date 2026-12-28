
import { supabase } from './lib/supabase';

const authUrl = import.meta.env.VITE_TELEGRAM_AUTH_URL;

export async function verifyTelegramUser() {
  const telegram = window.Telegram?.WebApp;

  if (!telegram?.initData) {
    throw new Error('Открой приложение через Telegram');
  }

  if (!authUrl) {
    throw new Error('Не указан адрес Telegram Auth');
  }

  if (!supabase) {
    throw new Error('Не настроено подключение к Supabase');
  }

  const response = await fetch(authUrl, {
    method: 'POST',
    headers: {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
  'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
},
    body: JSON.stringify({
      initData: telegram.initData,
    }),
  });

  const result = await response.json();

if (!response.ok) {
  console.error('ОШИБКА TELEGRAM AUTH:', response.status, result);
  throw new Error(result.error || `Ошибка сервера: ${response.status}`);
}

  if (
    !result.session?.access_token ||
    !result.session?.refresh_token
  ) {
    throw new Error('Сервер не вернул сессию Supabase');
  }

  const { data, error } = await supabase.auth.setSession({
    access_token: result.session.access_token,
    refresh_token: result.session.refresh_token,
  });

  if (error || !data.session) {
    throw new Error('Не удалось сохранить сессию Supabase');
  }

  return result.user;
}
