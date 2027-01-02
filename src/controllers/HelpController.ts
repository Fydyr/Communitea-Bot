import { Discord, SelectMenuComponent, Slash } from "discordx";
import {
  ActionRowBuilder,
  CommandInteraction,
  EmbedBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { DEFAULT_LANGUAGE, GuildSettingsService, type Language } from "../services/GuildSettingsService";
import { t, type MessageKey } from "../i18n";
import { USER_APP } from "./controllerUtils";

export const HELP_CATEGORIES = [
  "anecdotes",
  "quiz",
  "news",
  "progression",
  "translation",
  "config",
] as const;

export type HelpCategory = (typeof HELP_CATEGORIES)[number];

const CATEGORY_EMOJIS: Record<HelpCategory, string> = {
  anecdotes: "📚",
  quiz: "🧠",
  news: "📰",
  progression: "🏆",
  translation: "🌍",
  config: "⚙️",
};

function isHelpCategory(value: string): value is HelpCategory {
  return (HELP_CATEGORIES as readonly string[]).includes(value);
}

async function resolveHelpLang(guildId: string | null, locale?: string): Promise<Language> {
  if (guildId) {
    return GuildSettingsService.getLanguage(guildId);
  }
  const base = (locale ?? "").split("-")[0]?.toLowerCase() ?? "";
  return GuildSettingsService.isValidLanguage(base) ? base : DEFAULT_LANGUAGE;
}

function buildHelpView(lang: Language, selected?: HelpCategory): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<StringSelectMenuBuilder>[];
} {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTimestamp();

  if (selected) {
    const emoji = CATEGORY_EMOJIS[selected];
    const label = t(lang, `help.cat.${selected}.label` as MessageKey);
    const body = t(lang, `help.cat.${selected}.body` as MessageKey);
    embed.setTitle(`${emoji} ${label}`).setDescription(body);
  } else {
    embed
      .setTitle(t(lang, "help.title"))
      .setDescription(t(lang, "help.intro"));
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId("help:category")
    .setPlaceholder(t(lang, "help.placeholder"))
    .addOptions(
      HELP_CATEGORIES.map((category) =>
        new StringSelectMenuOptionBuilder()
          .setValue(category)
          .setLabel(t(lang, `help.cat.${category}.label` as MessageKey))
          .setDescription(t(lang, `help.cat.${category}.desc` as MessageKey))
          .setEmoji(CATEGORY_EMOJIS[category])
          .setDefault(category === selected)
      )
    );

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu);
  return { embeds: [embed], components: [row] };
}

@Discord()
export class HelpController {
  @Slash({
    name: "help",
    description: "Affiche l'aide interactive des commandes du bot",
    ...USER_APP,
  })
  async help(interaction: CommandInteraction): Promise<void> {
    const lang = await resolveHelpLang(interaction.guildId, interaction.locale);
    const view = buildHelpView(lang);
    await interaction.reply({ ...view, flags: 64 });
  }

  @SelectMenuComponent({ id: "help:category" })
  async selectCategory(interaction: StringSelectMenuInteraction): Promise<void> {
    const lang = await resolveHelpLang(interaction.guildId, interaction.locale);
    const chosen = interaction.values[0] ?? "";
    const category = isHelpCategory(chosen) ? chosen : undefined;
    const view = buildHelpView(lang, category);
    await interaction.update(view);
  }
}
