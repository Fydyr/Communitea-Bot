import type { MessageKey } from "./fr";

export const en: Record<MessageKey, string> = {
  "common.notInGuild": "❌ This command must be used in a server.",
  "common.error": "❌ An error occurred.",

  "setup.updated": "✅ Configuration updated for <#{channel}>{roleSuffix}.",
  "setup.created": "✅ Anecdotes will be sent to <#{channel}>{roleSuffix}.",
  "setup.roleSuffix": " mentioning <@&{role}>",
  "setup.error": "❌ An error occurred during configuration.",

  "remove.success": "✅ The channel <#{channel}> will no longer receive anecdotes.",
  "remove.notConfigured": "⚠️ The channel <#{channel}> was not configured for anecdotes.",
  "remove.error": "❌ An error occurred while removing the configuration.",

  "list.empty": "📭 No channel is configured for anecdotes on this server.\nUse `/setup` to configure one.",
  "list.title": "📚 Configured anecdote channels",
  "list.footer": "{count} channel(s) configured",

  "send.noPermission": "❌ You don't have permission to use this command.",
  "send.noChannel": "❌ No channel is configured for anecdotes on this server.\nUse `/setup` to configure one.",
  "send.success": "✅ Anecdote sent to: {channels}",
  "send.error": "❌ Error while sending the anecdote. Check the logs.",

  "stats.title": "📊 Anecdote statistics",
  "stats.sent": "📤 Anecdotes sent",
  "stats.channelsGlobal": "🌐 Channels (global)",
  "stats.channelsGuild": "📍 Channels (this server)",

  "hourAdd.invalid": "❌ The hour must be an integer between 0 and 23.",
  "hourAdd.exists": "⚠️ The hour {hour}:00 is already configured.",
  "hourAdd.added": "✅ Hour {hour}:00 added. Sending hours: {hours}.",

  "hourRemove.notPresent": "⚠️ The hour {hour}:00 is not configured.",
  "hourRemove.removed": "✅ Hour {hour}:00 removed. Sending hours: {hours}.",
  "hourRemove.emptied": "✅ Hour {hour}:00 removed. No hours are configured anymore: this server will no longer receive automatic anecdotes (manual sending still works).",

  "schedule.title": "🗓️ Anecdote schedule",
  "schedule.hours": "🕐 Sending hours",
  "schedule.timezone": "🌍 Time zone",
  "schedule.language": "🗣️ Language",
  "schedule.noHours": "None (automatic sending disabled)",
  "schedule.defaultNote": "ℹ️ Default values (no custom configuration).",

  "timezone.invalid": "❌ Invalid time zone. Example: `Europe/Paris`.",
  "timezone.success": "✅ Time zone set to `{timezone}`.",

  "language.success": "✅ Language set to **{language}**.",

  "translate.title": "🌍 Translation to {language}",
  "translate.footer": "Automatically translated",
  "translate.empty": "⚠️ This message contains no translatable text.",
  "translate.failed": "❌ Unable to translate this message right now.",

  "translation.enabled": "✅ Automatic flag-reaction translation enabled on this server.",
  "translation.disabled": "✅ Automatic flag-reaction translation disabled on this server.",

  "schedule.translation": "🌍 Auto-translation",
  "schedule.enabled": "Enabled",
  "schedule.disabled": "Disabled",

  "about.failed": "❌ Couldn't generate an anecdote on this topic. Try again later.",

  "theme.langages": "Programming languages",
  "theme.entreprises": "Tech companies",
  "theme.personnalites": "Tech figures",
  "theme.jeux-video": "Video games",
  "theme.securite": "Cybersecurity",
  "theme.hardware": "Computer hardware",
  "theme.web": "Web and internet",
  "theme.ia": "Artificial intelligence",
  "theme.histoire": "Computing history",

  "themeAdd.invalid": "❌ Unknown theme.",
  "themeAdd.exists": "⚠️ The theme **{theme}** is already active.",
  "themeAdd.added": "✅ Theme **{theme}** added. Active themes: {themes}.",
  "themeRemove.notPresent": "⚠️ The theme **{theme}** is not active.",
  "themeRemove.removed": "✅ Theme **{theme}** removed. Active themes: {themes}.",

  "schedule.themes": "🏷️ Themes",
  "schedule.allThemes": "All",
  "schedule.quizHours": "🧠 Scheduled quizzes",

  "quiz.title": "🧠 Quiz",
  "quiz.footer": "You have {minutes} min to answer",
  "quiz.correct": "✅ Correct! {explanation}",
  "quiz.incorrect": "❌ Wrong answer. The correct answer was: **{answer}**.\n{explanation}",
  "quiz.reveal": "✅ Answer: **{answer}**",
  "quiz.failed": "❌ Couldn't generate a quiz. Try again later.",
  "quiz.alreadyAnswered": "⚠️ You have already answered this quiz.",
  "quiz.expired": "⌛ This quiz has ended or could not be found.",
  "quiz.stats": "📊 {participants} participant(s) · {correct} correct answer(s) ({rate}%)",
  "quiz.statsEmpty": "📊 No participants for this quiz.",
  "quiz.difficulty.facile": "Easy",
  "quiz.difficulty.moyen": "Medium",
  "quiz.difficulty.difficile": "Hard",

  "quizSetup.created": "✅ Quizzes will be sent to <#{channel}>{roleSuffix}.",
  "quizSetup.updated": "✅ Quiz configuration updated for <#{channel}>{roleSuffix}.",
  "quizSetup.error": "❌ An error occurred while configuring quizzes.",
  "quizRemove.success": "✅ Channel <#{channel}> will no longer receive dedicated quizzes.",
  "quizRemove.notConfigured": "⚠️ Channel <#{channel}> was not configured for quizzes.",
  "quizList.empty": "📭 No dedicated channel is configured for quizzes (anecdote channels are used by default).\nUse `/quiz-setup` to set one up.",
  "quizList.title": "🧠 Configured quiz channels",
  "quizList.footer": "{count} channel(s) configured",

  "channel.missingPermissions": "❌ Missing permissions in <#{channel}>: `{permissions}`. Grant them to the bot before configuring this channel.",

  "quizHour.exists": "⚠️ The quiz hour {hour}:00 is already configured.",
  "quizHour.added": "✅ Quiz hour {hour}:00 added. Scheduled quizzes: {hours}.",
  "quizHour.notPresent": "⚠️ The quiz hour {hour}:00 is not configured.",
  "quizHour.removed": "✅ Quiz hour {hour}:00 removed. Scheduled quizzes: {hours}.",
  "quizHour.emptied": "✅ Quiz hour {hour}:00 removed. No more scheduled quizzes.",

  "history.title": "📜 Anecdote history",
  "history.empty": "📭 No anecdote has been sent on this server yet.",
  "history.footer": "Page {page}/{pages} · {total} anecdote(s)",

  "level.up": "🎉 <@{user}> reached level **{level}**!",
  "level.title": "📊 Stats for {user}",
  "level.level": "🏆 Level",
  "level.xp": "✨ XP",
  "level.quiz": "🧠 Quiz (correct / answered)",
  "level.notInGuild": "❌ Levels are only available in a server.",

  "leaderboard.xpTitle": "🏆 XP leaderboard",
  "leaderboard.quizTitle": "🧠 Quiz leaderboard",
  "leaderboard.empty": "Nobody has earned XP on this server yet.",
  "leaderboard.quizEmpty": "Nobody has answered a quiz on this server yet.",
  "leaderboard.xpLine": "**{rank}.** <@{user}> · level {level} ({xp} XP)",
  "leaderboard.quizLine": "**{rank}.** <@{user}> · {correct} correct / {answered}",

  "recap.title": "🏆 Anecdote of the week",
  "recap.description": "The most appreciated anecdote of the last 7 days ({up} 👍 / {down} 👎):\n\n**{title}**\n[View the message]({url})",

  "newsSetup.created": "✅ News will be sent to <#{channel}>{roleSuffix}.",
  "newsSetup.updated": "✅ News configuration updated for <#{channel}>{roleSuffix}.",
  "newsSetup.error": "❌ An error occurred while configuring news.",

  "newsRemove.success": "✅ Channel <#{channel}> will no longer receive news.",
  "newsRemove.notConfigured": "⚠️ Channel <#{channel}> was not configured for news.",

  "newsList.empty": "📭 No channel is configured for news on this server.\nUse `/news-setup` to set one up.",
  "newsList.title": "📰 Configured news channels",
  "newsList.footer": "{count} channel(s) configured",

  "newsHour.added": "✅ News hour {hour}:00 added. Scheduled news: {hours}.",
  "newsHour.exists": "⚠️ News hour {hour}:00 is already configured.",
  "newsHour.notPresent": "⚠️ News hour {hour}:00 is not configured.",
  "newsHour.removed": "✅ News hour {hour}:00 removed. Scheduled news: {hours}.",
  "newsHour.emptied": "✅ News hour {hour}:00 removed. No news scheduled anymore.",

  "news.title": "📰 Tech news — {date}",
  "news.footer": "Sources: {sources}",
  "news.degraded": "⚠️ Automatic summaries unavailable: only titles and links are shown.",
  "news.unverified": "⚠️ Generated without a web search: check the sources before sharing.",
  "news.failed": "❌ Could not fetch the news. Try again later.",
  "news.noChannel": "❌ No channel is configured for news on this server.\nUse `/news-setup` to set one up.",
  "news.success": "✅ News sent to: {channels}",

  "schedule.newsHours": "📰 Scheduled news",
};
