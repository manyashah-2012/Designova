// Central preset list. Edit here only. `verified: null` = not yet checked against official platform docs.
const P = (platform, name, w, h, category, status = 'Recommended') => ({
  id: (platform + '-' + name).toLowerCase().replace(/[^a-z0-9]+/g, '-'), platform, name, w, h, category, status, verified: null,
});
const PRESETS = [
  P('Instagram', 'Square post', 1080, 1080, 'Post'), P('Instagram', 'Portrait post', 1080, 1350, 'Post'),
  P('Instagram', 'Tall post', 1080, 1440, 'Post', 'Common'), P('Instagram', 'Landscape post', 1080, 566, 'Post', 'Common'),
  P('Instagram', 'Reel / Story', 1080, 1920, 'Story'), P('Instagram', 'Profile picture', 320, 320, 'Profile'),
  P('YouTube', 'Video thumbnail', 1280, 720, 'Thumbnail'), P('YouTube', 'Channel banner', 2560, 1440, 'Banner'),
  P('YouTube', 'Profile picture', 800, 800, 'Profile'), P('YouTube', 'Shorts cover', 1080, 1920, 'Story', 'Common'),
  P('Facebook', 'Square post', 1080, 1080, 'Post'), P('Facebook', 'Landscape post', 1200, 630, 'Post'),
  P('Facebook', 'Story', 1080, 1920, 'Story'), P('Facebook', 'Cover photo', 851, 315, 'Banner'),
  P('Facebook', 'Event cover', 1920, 1005, 'Banner', 'Common'), P('Facebook', 'Profile picture', 400, 400, 'Profile'),
  P('LinkedIn', 'Square post', 1200, 1200, 'Post'), P('LinkedIn', 'Landscape post', 1200, 627, 'Post'),
  P('LinkedIn', 'Portrait post', 1080, 1350, 'Post', 'Common'), P('LinkedIn', 'Personal banner', 1584, 396, 'Banner'),
  P('LinkedIn', 'Company banner', 1128, 191, 'Banner'), P('LinkedIn', 'Article cover', 1200, 644, 'Thumbnail', 'Common'),
  P('Pinterest', 'Standard Pin', 1000, 1500, 'Post'), P('Pinterest', 'Square Pin', 1000, 1000, 'Post'),
  P('Pinterest', 'Vertical Pin', 1080, 1920, 'Story', 'Common'),
  P('X', 'Square post', 1200, 1200, 'Post'), P('X', 'Landscape post', 1600, 900, 'Post'), P('X', 'Header', 1500, 500, 'Banner'),
  P('TikTok', 'Video cover', 1080, 1920, 'Story'), P('TikTok', 'Square post', 1080, 1080, 'Post', 'Common'),
  P('Threads', 'Portrait post', 1080, 1350, 'Post', 'Common'), P('Threads', 'Landscape post', 1200, 675, 'Post', 'Common'),
  P('WhatsApp', 'Status', 1080, 1920, 'Story'), P('Snapchat', 'Story', 1080, 1920, 'Story'),
  P('Discord', 'Server banner', 960, 540, 'Banner'), P('Discord', 'Server icon', 512, 512, 'Profile'),
  P('Reddit', 'Community banner', 1920, 384, 'Banner', 'Common'), P('Twitch', 'Channel banner', 1200, 480, 'Banner', 'Common'),
  P('Website', 'Open Graph image', 1200, 630, 'Web'), P('Website', 'Hero image', 1920, 1080, 'Web'),
  P('Website', 'Blog featured image', 1200, 630, 'Web'), P('Website', 'Favicon', 512, 512, 'Web'),
];
