// Everything you'd normally want to change lives in this file.
//
// To add a video: copy a line in `videos`, paste the YouTube id, and set its length in seconds.
//   group:    which folder it sits in (an id from `groups`)
//   also:     an extra folder it should appear in (optional)
//   vertical: true for Shorts / 9:16
// The order here is the order on the timeline.
window.PORTFOLIO = {
  profile: {
    name: 'Shailesh Jaiswal',
    role: 'Motion designer & video editor',
    email: 'shaileshcarfts@gmail.com',
    instagram: 'shaileshcarfts',
    youtube: 'https://www.youtube.com/channel/UCJogrKY2hWwGfL6Rzy9odLw',
    timeZone: 'Asia/Kolkata',
    place: 'India'
  },

  groups: [
    { id: 'saas', name: 'SaaS', keywords: 'saas software product infographic crypto' },
    { id: 'explainers', name: 'Explainers', keywords: 'explainer infographic widescreen long form' },
    { id: 'short-form', name: 'Short form', keywords: 'short form shorts reels vertical infographic' },
    { id: 'talking-head', name: 'Talking head', keywords: 'talking head talkinghead interview', onTimeline: false }
  ],

  videos: [
    { id: 'f6yCZayRz48', title: 'Kaido AI', group: 'saas', seconds: 33 },
    { id: '_H1V_izM5O4', title: 'Kiwi Swap', group: 'saas', seconds: 90 },
    { id: 'CrPp8tKF6OM', title: 'Alto', group: 'saas', seconds: 71 },
    { id: 'TkP1ke5_JNQ', title: 'MarginFi', group: 'saas', seconds: 24 },
    { id: 'p4alG8td2qY', title: 'Kora Automation', group: 'explainers', also: 'talking-head', seconds: 27 },
    { id: 'xPr14CMHeVI', title: 'Indian Route', group: 'explainers', seconds: 8 },
    { id: 'VAPHMOwsGuM', title: 'The Truth About Sam Altman', group: 'short-form', seconds: 46, vertical: true },
    { id: 'yscOse1xhrs', title: 'Dream Client', group: 'short-form', seconds: 44, vertical: true },
    { id: 'ttOXtL8eFMA', title: 'Titan Academy', group: 'short-form', also: 'talking-head', seconds: 35, vertical: true },
    { id: 'ufyC5VimXZE', title: 'BNB', group: 'short-form', also: 'talking-head', seconds: 22, vertical: true },
    { id: 'ABLsaHyX8UQ', title: 'Optogenetics', group: 'short-form', seconds: 7, vertical: true },
    { id: 'oYqnqw9oGW4', title: 'Short-form hook', group: 'short-form', seconds: 6, vertical: true }
  ],

  resources: [
    { id: 'project-files', name: 'Project files', detail: 'Google Drive folder', url: 'https://drive.google.com/drive/folders/1cwCtAw6xMDadTvah-BLzW03CIXIszWfC?usp=sharing' },
    { id: 'plugins', name: 'Plugins', detail: 'Google Drive folder', url: 'https://drive.google.com/drive/folders/1_jihAIffgAkcigmTzPjWU1ubIQ8XUDtO?usp=sharing' },
    { id: 'others', name: 'Others', detail: 'Google Drive folder', url: 'https://drive.google.com/drive/folders/1SgXy3nJHU5i8Hevewdff-3PmBARQQDSq?usp=sharing' }
  ],

  tools: [
    { name: 'After Effects', detail: 'Motion design and compositing', icon: 'assets/icons/after-effects.png' },
    { name: 'Premiere Pro', detail: 'Editing', icon: 'assets/icons/premiere-pro.png' },
    { name: 'DaVinci Resolve', detail: 'Editing and color', icon: 'assets/icons/davinci-resolve.png' },
    { name: 'Photoshop', detail: 'Design and thumbnails', icon: 'assets/icons/photoshop.png' },
    { name: 'Illustrator', detail: 'Vector work and logos', icon: 'assets/icons/illustrator.png' }
  ]
};
