
// nonwhitelist.js
// Discord.js v14 bot for Non-Whitelist applications
// IMPORTANT: never paste your bot token directly into code. Set an environment variable named TOKEN
// and run the bot with that environment variable. Example (Linux):
// TOKEN=your_token node nonwhitelist.js

const { Client, GatewayIntentBits, SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField, Partials } = require('discord.js');
const fs = require('fs');
const path = require('path');

const STAFF_CHANNEL_ID = '1430937334878179339';
const DATA_FILE = path.join(__dirname, 'applications.json');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel]
});

// ensure data file exists
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({}, null, 2));

let appLog = JSON.parse(fs.readFileSync(DATA_FILE));

client.once('ready', async () => {
  console.log(`${client.user.tag} is online — Non-Whitelist ready.`);
  // register slash command
  await client.application.commands.set([
    new SlashCommandBuilder().setName('apply-nonwhitelist').setDescription('Start the Non-Whitelist application')
  ]);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'apply-nonwhitelist') return;

  const guild = interaction.guild;
  const user = interaction.user;

  const questions = [
    "What is your Discord username and ID?",
    "What is your RedM in-game name?",
    "What time zone are you located in?",
    "How old are you?",
    "Do you have a working microphone?",
    "How did you find out about our server?",
    "Have you ever played RedM RP before? If so, where?",
    "What does the term “FailRP” mean to you?",
    "What is the meaning of “RDM” and “VDM”?",
    "Why do you want to join this server?",
    "What kind of RP character do you plan to play (backstory, traits, goals)?",
    "Are you aware this is a roleplay community and must remain in character at all times?",
    "Do you agree to follow all server rules and staff directions? (Yes/No)",
    "If you are caught breaking rules, do you understand you may be warned, kicked, or banned? (Yes/No)"
  ];

  const answers = [];

  try {
    // open DM
    const dm = await user.createDM();
    await dm.send(`👋 Hello ${user.username}! Let's start your Non-Whitelist application. You have 60 seconds per question.`);

    for (let i = 0; i < questions.length; i++) {
      await dm.send(`**Q${i+1}.** ${questions[i]}`);
      const collected = await dm.awaitMessages({ max: 1, time: 60000, errors: ['time'] });
      answers.push(collected.first().content);
    }

    await dm.send('✅ Thank you for filling out your Non-Whitelist application! Our staff will review it and let you know if you passed or not.');

    // build embed
    const embed = new EmbedBuilder()
      .setTitle('📝 Non-Whitelist Application')
      .setColor('Blue')
      .setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() })
      .setDescription(answers.map((a, i) => `**Q${i+1}:** ${questions[i]\n**A:** ${a}`).join('\n\n'))
      .setFooter({ text: `Applicant ID: ${user.id}` })
      .setTimestamp();

    const buttons = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`accept_nonwhitelist_${user.id}`).setLabel('✅ Accept').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`deny_nonwhitelist_${user.id}`).setLabel('❌ Deny').setStyle(ButtonStyle.Danger)
    );

    const staffChannel = await guild.channels.fetch(STAFF_CHANNEL_ID);
    await staffChannel.send({ embeds: [embed], components: [buttons] });

    // log to JSON
    appLog[user.id] = {
      userTag: user.tag,
      userId: user.id,
      type: 'NONWHITELIST',
      answers,
      timestamp: new Date().toISOString(),
      status: 'Pending'
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(appLog, null, 2));

    await interaction.reply({ content: '📨 Check your DMs to complete your Non-Whitelist application!', ephemeral: true });
  } catch (err) {
    console.error(err);
    await interaction.reply({ content: "⚠️ I couldn't DM you. Please make sure your DMs are open.", ephemeral: true });
  }
});

// Button handler
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  const parts = interaction.customId.split('_'); // e.g. accept_nonwhitelist_<id>
  const action = parts[0];
  const userId = parts[2];
  if (!userId) return;

  // permission check
  if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
    return interaction.reply({ content: "❌ You don't have permission to do this.", ephemeral: true });
  }

  const applicant = await client.users.fetch(userId).catch(() => null);
  if (!applicant) return interaction.reply({ content: "⚠️ Applicant not found.", ephemeral: true });

  if (action === 'accept') {
    await applicant.send('🎉 Congratulations! Your Non-Whitelist Application has been accepted. Welcome!');
    await interaction.reply({ content: `✅ Application for ${applicant.tag} accepted.`, ephemeral: true });

    if (appLog[userId]) {
      appLog[userId].status = 'Accepted';
      appLog[userId].reviewedBy = interaction.user.tag;
      fs.writeFileSync(DATA_FILE, JSON.stringify(appLog, null, 2));
    }
  }

  if (action === 'deny') {
    await interaction.reply({ content: '✏️ Please type your denial reason (you have 60 seconds):', ephemeral: true });
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 60000 }).catch(() => null);
    const reason = collected?.first()?.content || 'No reason provided.';
    await applicant.send(`❌ Your Non-Whitelist Application has been denied.\n**Reason:** ${reason}`);
    await interaction.followUp({ content: `🚫 Application for ${applicant.tag} denied. Reason: ${reason}`, ephemeral: true });

    if (appLog[userId]) {
      appLog[userId].status = 'Denied';
      appLog[userId].reason = reason;
      appLog[userId].reviewedBy = interaction.user.tag;
      fs.writeFileSync(DATA_FILE, JSON.stringify(appLog, null, 2));
    }
  }
});

// login using environment variable
if (!process.env.TOKEN) {
  console.error('ERROR: process.env.TOKEN is not set. Set your bot token as an environment variable named TOKEN.');
  process.exit(1);
}
client.login(process.env.TOKEN);
