import type { MessageKey } from "./fr";

export const es: Record<MessageKey, string> = {
  "common.notInGuild": "❌ Este comando debe usarse en un servidor.",
  "common.error": "❌ Se ha producido un error.",

  "setup.updated": "✅ Configuración actualizada para <#{channel}>{roleSuffix}.",
  "setup.created": "✅ Las anécdotas se enviarán a <#{channel}>{roleSuffix}.",
  "setup.roleSuffix": " mencionando a <@&{role}>",
  "setup.error": "❌ Se ha producido un error durante la configuración.",

  "remove.success": "✅ El canal <#{channel}> ya no recibirá anécdotas.",
  "remove.notConfigured": "⚠️ El canal <#{channel}> no estaba configurado para las anécdotas.",
  "remove.error": "❌ Se ha producido un error al eliminar la configuración.",

  "list.empty": "📭 Ningún canal está configurado para las anécdotas en este servidor.\nUsa `/setup` para configurar uno.",
  "list.title": "📚 Canales de anécdotas configurados",
  "list.footer": "{count} canal(es) configurado(s)",

  "send.noPermission": "❌ No tienes permiso para usar este comando.",
  "send.noChannel": "❌ Ningún canal está configurado para las anécdotas en este servidor.\nUsa `/setup` para configurar uno.",
  "send.success": "✅ Anécdota enviada a: {channels}",
  "send.error": "❌ Error al enviar la anécdota. Consulta los registros.",

  "stats.title": "📊 Estadísticas de las anécdotas",
  "stats.sent": "📤 Anécdotas enviadas",
  "stats.channelsGlobal": "🌐 Canales (global)",
  "stats.channelsGuild": "📍 Canales (este servidor)",

  "hourAdd.invalid": "❌ La hora debe ser un número entero entre 0 y 23.",
  "hourAdd.exists": "⚠️ La hora {hour}:00 ya está configurada.",
  "hourAdd.added": "✅ Hora {hour}:00 añadida. Horas de envío: {hours}.",

  "hourRemove.notPresent": "⚠️ La hora {hour}:00 no está configurada.",
  "hourRemove.removed": "✅ Hora {hour}:00 eliminada. Horas de envío: {hours}.",
  "hourRemove.emptied": "✅ Hora {hour}:00 eliminada. Ya no hay ninguna hora configurada: este servidor ya no recibirá anécdotas automáticas (el envío manual sigue funcionando).",

  "schedule.title": "🗓️ Horario de las anécdotas",
  "schedule.hours": "🕐 Horas de envío",
  "schedule.timezone": "🌍 Zona horaria",
  "schedule.language": "🗣️ Idioma",
  "schedule.noHours": "Ninguna (envíos automáticos desactivados)",
  "schedule.defaultNote": "ℹ️ Valores por defecto (sin configuración personalizada).",

  "timezone.invalid": "❌ Zona horaria no válida. Ejemplo: `Europe/Paris`.",
  "timezone.success": "✅ Zona horaria configurada en `{timezone}`.",

  "language.success": "✅ Idioma configurado en **{language}**.",

  "translate.title": "🌍 Traducción al {language}",
  "translate.footer": "Traducido automáticamente",
  "translate.empty": "⚠️ Este mensaje no contiene texto traducible.",
  "translate.failed": "❌ No se pudo traducir este mensaje en este momento.",

  "translation.enabled": "✅ Traducción automática por reacción de bandera activada en este servidor.",
  "translation.disabled": "✅ Traducción automática por reacción de bandera desactivada en este servidor.",

  "schedule.translation": "🌍 Traducción auto",
  "schedule.enabled": "Activada",
  "schedule.disabled": "Desactivada",

  "about.failed": "❌ No se pudo generar una anécdota sobre este tema. Inténtalo más tarde.",

  "theme.langages": "Lenguajes de programación",
  "theme.entreprises": "Empresas tecnológicas",
  "theme.personnalites": "Personalidades tech",
  "theme.jeux-video": "Videojuegos",
  "theme.securite": "Ciberseguridad",
  "theme.hardware": "Hardware informático",
  "theme.web": "Web e internet",
  "theme.ia": "Inteligencia artificial",
  "theme.histoire": "Historia de la informática",

  "themeAdd.invalid": "❌ Tema desconocido.",
  "themeAdd.exists": "⚠️ El tema **{theme}** ya está activo.",
  "themeAdd.added": "✅ Tema **{theme}** añadido. Temas activos: {themes}.",
  "themeRemove.notPresent": "⚠️ El tema **{theme}** no está activo.",
  "themeRemove.removed": "✅ Tema **{theme}** eliminado. Temas activos: {themes}.",

  "schedule.themes": "🏷️ Temas",
  "schedule.allThemes": "Todos",
  "schedule.quizHours": "🧠 Cuestionarios programados",

  "quiz.title": "🧠 Cuestionario",
  "quiz.footer": "Tienes {minutes} min para responder",
  "quiz.correct": "✅ ¡Correcto! {explanation}",
  "quiz.incorrect": "❌ Respuesta incorrecta. La respuesta correcta era: **{answer}**.\n{explanation}",
  "quiz.reveal": "✅ Respuesta: **{answer}**",
  "quiz.failed": "❌ No se pudo generar un cuestionario. Inténtalo más tarde.",
  "quiz.alreadyAnswered": "⚠️ Ya has respondido a este cuestionario.",
  "quiz.expired": "⌛ Este cuestionario ha terminado o no se encontró.",
  "quiz.stats": "📊 {participants} participante(s) · {correct} respuesta(s) correcta(s) ({rate}%)",
  "quiz.statsEmpty": "📊 Ningún participante en este cuestionario.",
  "quiz.difficulty.facile": "Fácil",
  "quiz.difficulty.moyen": "Medio",
  "quiz.difficulty.difficile": "Difícil",

  "quizSetup.created": "✅ Los cuestionarios se enviarán a <#{channel}>{roleSuffix}.",
  "quizSetup.updated": "✅ Configuración de cuestionarios actualizada para <#{channel}>{roleSuffix}.",
  "quizSetup.error": "❌ Se produjo un error al configurar los cuestionarios.",
  "quizRemove.success": "✅ El canal <#{channel}> ya no recibirá cuestionarios dedicados.",
  "quizRemove.notConfigured": "⚠️ El canal <#{channel}> no estaba configurado para cuestionarios.",
  "quizList.empty": "📭 Ningún canal dedicado está configurado para cuestionarios (se usan los canales de anécdotas por defecto).\nUsa `/quiz-setup` para configurar uno.",
  "quizList.title": "🧠 Canales de cuestionarios configurados",
  "quizList.footer": "{count} canal(es) configurado(s)",

  "channel.missingPermissions": "❌ Faltan permisos en <#{channel}>: `{permissions}`. Concédeselos al bot antes de configurar este canal.",

  "quizHour.exists": "⚠️ La hora de cuestionario {hour}:00 ya está configurada.",
  "quizHour.added": "✅ Hora de cuestionario {hour}:00 añadida. Cuestionarios programados: {hours}.",
  "quizHour.notPresent": "⚠️ La hora de cuestionario {hour}:00 no está configurada.",
  "quizHour.removed": "✅ Hora de cuestionario {hour}:00 eliminada. Cuestionarios programados: {hours}.",
  "quizHour.emptied": "✅ Hora de cuestionario {hour}:00 eliminada. No hay más cuestionarios programados.",

  "history.title": "📜 Historial de anécdotas",
  "history.empty": "📭 Aún no se ha enviado ninguna anécdota en este servidor.",
  "history.footer": "Página {page}/{pages} · {total} anécdota(s)",

  "level.up": "🎉 ¡<@{user}> sube al nivel **{level}**!",
  "level.title": "📊 Estadísticas de {user}",
  "level.level": "🏆 Nivel",
  "level.xp": "✨ XP",
  "level.quiz": "🧠 Cuestionario (correctas / respondidas)",
  "level.notInGuild": "❌ Los niveles solo están disponibles en un servidor.",

  "leaderboard.xpTitle": "🏆 Clasificación de XP",
  "leaderboard.quizTitle": "🧠 Clasificación de cuestionarios",
  "leaderboard.empty": "Nadie ha ganado XP en este servidor todavía.",
  "leaderboard.quizEmpty": "Nadie ha respondido un cuestionario en este servidor todavía.",
  "leaderboard.xpLine": "**{rank}.** <@{user}> · nivel {level} ({xp} XP)",
  "leaderboard.quizLine": "**{rank}.** <@{user}> · {correct} correctas / {answered}",

  "recap.title": "🏆 Anécdota de la semana",
  "recap.description": "La anécdota más apreciada de los últimos 7 días ({up} 👍 / {down} 👎):\n\n**{title}**\n[Ver el mensaje]({url})",

  "newsSetup.created": "✅ Las noticias se enviarán a <#{channel}>{roleSuffix}.",
  "newsSetup.updated": "✅ Configuración de noticias actualizada para <#{channel}>{roleSuffix}.",
  "newsSetup.error": "❌ Se produjo un error al configurar las noticias.",

  "newsRemove.success": "✅ El canal <#{channel}> ya no recibirá noticias.",
  "newsRemove.notConfigured": "⚠️ El canal <#{channel}> no estaba configurado para noticias.",

  "newsList.empty": "📭 Ningún canal está configurado para noticias en este servidor.\nUsa `/news-setup` para configurar uno.",
  "newsList.title": "📰 Canales de noticias configurados",
  "newsList.footer": "{count} canal(es) configurado(s)",

  "newsHour.added": "✅ Hora de noticias {hour}:00 añadida. Noticias programadas: {hours}.",
  "newsHour.exists": "⚠️ La hora de noticias {hour}:00 ya está configurada.",
  "newsHour.notPresent": "⚠️ La hora de noticias {hour}:00 no está configurada.",
  "newsHour.removed": "✅ Hora de noticias {hour}:00 eliminada. Noticias programadas: {hours}.",
  "newsHour.emptied": "✅ Hora de noticias {hour}:00 eliminada. Ya no hay noticias programadas.",

  "news.title": "📰 Actualidad tecnológica — {date}",
  "news.footer": "Fuentes: {sources}",
  "news.degraded": "⚠️ Resúmenes automáticos no disponibles: solo se muestran títulos y enlaces.",
  "news.unverified": "⚠️ Generado sin búsqueda web: verifica las fuentes antes de compartir.",
  "news.failed": "❌ No se pudieron obtener las noticias. Inténtalo más tarde.",
  "news.noChannel": "❌ Ningún canal está configurado para noticias en este servidor.\nUsa `/news-setup` para configurar uno.",
  "news.success": "✅ Noticias enviadas a: {channels}",

  "schedule.newsHours": "📰 Noticias programadas",
};
