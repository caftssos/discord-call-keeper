
const { Client, GatewayIntentBits } = require('discord.js');
const {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.once('ready', async () => {
  console.log(`${client.user.tag} is online!`);

  const guild = client.guilds.cache.first();

  if (!guild) {
    console.log('No server found!');
    return;
  }

  const channel = guild.channels.cache.find(
    c => c.name.toLowerCase() === 'kit-corner' && c.isVoiceBased()
  );

  if (!channel) {
    console.log('Voice channel Kit-Corner not found!');
    return;
  }

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: guild.id,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: true
  });

  connection.on('error', console.error);

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 30000);
    console.log('Successfully joined Kit-Corner!');
  } catch (error) {
    console.error('Could not join voice channel:', error);
  }
});

client.login(process.env.DISCORD_TOKEN);
