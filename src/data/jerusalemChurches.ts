/** Jerusalem churches visitor data, checked against the Christian Information Center's 15 September 2026 shrine listing and named site operators. Coordinates cross-checked against named site-location records. Do not infer that published access implies access during services. */
export type ChurchArea = "old" | "olives" | "zion" | "karem";
export type JerusalemChurch = {
  id: string;
  area: ChurchArea;
  name: string;
  tradition: string;
  description: string;
  highlight: string;
  hours: string;
  admission: string;
  tip: string;
  lat: number;
  lon: number;
  photo: string | null;
  feature: boolean;
  photoAlt: string;
  photoCredit?: string;
  photoSourceUrl?: string;
  photoLicenseUrl?: string;
  officialUrl?: string;
  officialLabel?: string;
};
export type ChurchAreaInfo = {
  id: ChurchArea;
  title: string;
  intro: string;
  cardIntro: string;
  color: string;
};
export const churchAreas: ChurchAreaInfo[] = [
  {
    id: "old",
    cardIntro: "Holy Sepulchre, Via Dolorosa and historic churches.",
    title: "Old City churches",
    intro:
      "Start with the Church of the Holy Sepulchre and the Via Dolorosa, then choose smaller churches nearby. The alleys are walkable but include steps, crowds and uneven paving.",
    color: "#2563eb",
  },
  {
    id: "olives",
    cardIntro: "Gethsemane, Pater Noster and the Chapel of the Ascension.",
    title: "Mount of Olives & Kidron Valley",
    intro:
      "Gethsemane lies near the foot of the hill, while Pater Noster and the Chapel of the Ascension are higher. A downhill visit still involves steep sections.",
    color: "#15803d",
  },
  {
    id: "zion",
    cardIntro: "Dormition Abbey, the Cenacle and St Peter in Gallicantu.",
    title: "Mount Zion churches",
    intro:
      "Dormition Abbey, the Cenacle and St Peter in Gallicantu are close together, but each site has its own visiting hours and entry rules.",
    color: "#b45309",
  },
  {
    id: "karem",
    cardIntro: "Pilgrimage churches in a historic hillside village.",
    title: "Ein Karem churches",
    intro:
      "A separate journey west of central Jerusalem, with two major pilgrimage churches on different levels of the village.",
    color: "#9333ea",
  },
];
export const jerusalemChurches: JerusalemChurch[] = [
  {
    id: "holy-sepulchre",
    area: "old",
    name: "Church of the Holy Sepulchre",
    tradition: "Shared by several Christian communities",
    description:
      "The traditional place of Jesus' crucifixion, burial and resurrection, with the Edicule, Calvary and chapels maintained by different Christian communities.",
    highlight: "Calvary, the Edicule and the rotunda",
    hours: "Daily: summer 05:00–20:45, October until 20:00, winter 04:00–19:00, March until 19:30",
    admission: "Free general entry",
    tip: "Allow time for queues at the Edicule and active liturgies. Access to chapels varies.",
    lat: 31.77846,
    lon: 35.22956,
    photo: "/images/attractions/old-jerusalem-holy-sepulchre.webp",
    feature: true,
    photoAlt: "Stone facade of the Church of the Holy Sepulchre in Jerusalem's Old City",
    officialUrl: "https://www.custodia.org/en/sanctuaries/basilica-of-the-holy-sepulchre/",
    officialLabel: "Franciscan sanctuary information",
  },
  {
    id: "st-anne",
    area: "old",
    name: "Church of St Anne & Pools of Bethesda",
    tradition: "Roman Catholic · Missionaries of Africa",
    description:
      "A striking Crusader-era church beside the archaeological Pools of Bethesda, traditionally associated with Mary's birthplace.",
    highlight: "Stone vaulting, resonant acoustics and the ancient pools",
    hours: "Mon–Sat 08:00–12:00 and 14:00–16:00, closed Sunday",
    admission: "₪12, students ₪10",
    tip: "Pair this with the eastern end of the Via Dolorosa, near Lion's Gate.",
    lat: 31.7814,
    lon: 35.2364,
    photo: "/images/jerusalem/churches/st-anne.webp",
    feature: true,
    photoAlt: "Stone exterior and courtyard of St Anne's Church near the Pools of Bethesda",
    officialUrl: "https://ste-anne-jerusalem.org/en/",
    officialLabel: "St Anne official website",
    photoSourceUrl:
      "https://commons.wikimedia.org/wiki/File:Church_of_St_Anne_(Jerusalem)_(05).jpg",
  },
  {
    id: "redeemer",
    area: "old",
    name: "Lutheran Church of the Redeemer",
    tradition: "Lutheran",
    description:
      "A nineteenth-century Protestant church beside the Holy Sepulchre. Its tower is an excellent way to orient yourself above the Old City.",
    highlight: "Bell tower and Jerusalem rooftop views",
    hours:
      "Verify before visiting: the church operator lists Tue–Sat 11:00–15:00 for visitor facilities but currently says the archaeological park is closed",
    admission:
      "Church entry and tower: confirm current access and charges. The archaeological park is reported closed.",
    tip: "The official website lists a temporary archaeological-park closure. Check current opening arrangements for the tower and exhibition before visiting.",
    lat: 31.777846,
    lon: 35.230419,
    photo: "/images/jerusalem/churches/redeemer.webp",
    feature: false,
    photoAlt: "Lutheran Church of the Redeemer in Jerusalem with its prominent bell tower",
    officialUrl: "https://church-of-the-redeemer-jerusalem.info/contact/opening?lang=en",
    officialLabel: "Redeemer visitor information",
    photoSourceUrl:
      "https://commons.wikimedia.org/wiki/File:Lutheran_Church_of_the_Redeemer,_Jerusalem_299.jpg",
    photoCredit: "Gabrielw.tour · CC BY-SA 3.0 · edited",
    photoLicenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  {
    id: "st-james",
    area: "old",
    name: "Cathedral of St James",
    tradition: "Armenian Apostolic",
    description:
      "A richly decorated twelfth-century cathedral at the heart of Jerusalem's Armenian Christian community, used primarily for worship.",
    highlight: "Oil lamps, patterned tiles and Armenian liturgy",
    hours: "Mon–Fri and Sun 06:30–07:30, daily 15:00–15:30, Sat 06:30–10:00",
    admission: "Confirm access",
    tip: "Visitors are usually admitted during these brief periods of worship. Respect the services and check access in advance.",
    lat: 31.774616,
    lon: 35.229058,
    photo: "/images/jerusalem/churches/st-james.webp",
    feature: false,
    photoAlt:
      "Ornate iron gate and painted religious artwork at the Armenian Cathedral of St James",
    photoSourceUrl:
      "https://commons.wikimedia.org/wiki/File:Entrance_to_the_Cathedral_of_Saint_James_in_the_Armenian_Quarter_of_Jerusalem.jpg",
    photoCredit: "John S Y Lee · CC BY 2.0 · edited",
    photoLicenseUrl: "https://creativecommons.org/licenses/by/2.0/",
  },
  {
    id: "flagellation",
    area: "old",
    name: "Church of the Flagellation",
    tradition: "Roman Catholic · Franciscan",
    description:
      "Part of the Franciscan complex near the beginning of the traditional Via Dolorosa, recalling the scourging of Jesus.",
    highlight: "Courtyard and early Stations of the Cross",
    hours: "Daily 07:00–18:00 in summer, until 17:00 in winter",
    admission: "Church: check at entrance",
    tip: "The Terra Sancta Museum on the same grounds has separate hours and admission.",
    lat: 31.78044,
    lon: 35.233973,
    photo: "/images/jerusalem/churches/flagellation.webp",
    feature: false,
    photoAlt: "Carved stone facade and entrance of the Church of the Flagellation",
    officialUrl: "https://www.custodia.org/en/sanctuaries/flagellation/",
    officialLabel: "Franciscan sanctuary information",
    photoSourceUrl: "https://commons.wikimedia.org/wiki/File:449.Flagellation_Church.Jerusalem.jpg",
  },
  {
    id: "ecce-homo",
    area: "old",
    name: "Ecce Homo Basilica",
    tradition: "Roman Catholic · Sisters of Notre Dame de Sion",
    description:
      "A chapel along the Via Dolorosa near the Roman-period arch and the ancient pavement known as the Lithostrotos.",
    highlight: "Ecce Homo arch and Lithostrotos",
    hours:
      "Daily 08:00–17:00 for the Lithostrotos. Good Friday visits are for prayer only. The basilica is available for prayer and worship with separate arrangements.",
    admission: "Check the site for any ticketed sections",
    tip: "The arch is Roman-period. Its association with the trial of Jesus is traditional, not archaeologically established.",
    lat: 31.7803,
    lon: 35.2333,
    photo: "/images/jerusalem/churches/ecce-homo.webp",
    feature: false,
    photoAlt: "Interior of the Ecce Homo Basilica showing its vaulted nave, altar and cross",
    officialUrl: "https://www.eccehomopilgrimhouse.com/litho",
    officialLabel: "Ecce Homo basilica and visiting hours",
  },
  {
    id: "christ-church",
    area: "old",
    name: "Christ Church Jerusalem",
    tradition: "Anglican / evangelical",
    description:
      "A historic Protestant church near Jaffa Gate, with a heritage center explaining the community's nineteenth-century history.",
    highlight: "Heritage center and distinctive church interior",
    hours: "Wed–Fri and Sun 09:00–15:00, closed Mon, Tue and Sat",
    admission: "Check heritage-center arrangements",
    tip: "Groups must arrange visits with the heritage center in advance.",
    lat: 31.7761,
    lon: 35.2291,
    photo: "/images/jerusalem/churches/christ-church.webp",
    feature: false,
    photoAlt: "Sandstone facade and Gothic windows of Christ Church near Jerusalem's Jaffa Gate",
    officialUrl: "https://christchurchjerusalem.org/contact/",
    officialLabel: "Christ Church visitor contacts",
    photoSourceUrl:
      "https://commons.wikimedia.org/wiki/File:Christ_Church,_Jerusalem,_2019_(01).jpg",
    photoCredit: "Bahnfrend · CC BY-SA 4.0 · edited",
    photoLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    id: "st-mark",
    area: "old",
    name: "Church of St Mark",
    tradition: "Syriac Orthodox",
    description:
      "A small living church preserving the Syriac Christian tradition, with its own account of the site of the Last Supper.",
    highlight: "Syriac heritage and traditional Upper Room association",
    hours: "Mon–Fri 08:30–15:30, Sat until 14:00, closed Sunday",
    admission: "Check access",
    tip: "Compare its Upper Room tradition with the Cenacle on Mount Zion.",
    lat: 31.775913,
    lon: 35.230419,
    photo: "/images/jerusalem/churches/st-mark.webp",
    feature: false,
    photoAlt: "Stone doorway of St Mark's Syriac Orthodox Church with its Syriac inscription",
    officialUrl: "https://syriacorthodoxarchdiocese.wordpress.com/about/",
    officialLabel: "Syriac Orthodox community",
    photoSourceUrl: "https://commons.wikimedia.org/wiki/File:St_Mark%27s_Chapel_in_Jerusalem.jpg",
    photoCredit: "momo · CC BY 2.0 · edited",
    photoLicenseUrl: "https://creativecommons.org/licenses/by/2.0/",
  },
  {
    id: "alexander-nevsky",
    area: "old",
    name: "Church of St Alexander Nevsky",
    tradition: "Russian Orthodox",
    description:
      "An intimate late-nineteenth-century church and archaeological compound near the Holy Sepulchre, associated with the traditional Judgment Gate.",
    highlight: "Threshold and nineteenth-century Russian archaeological work",
    hours: "Generally 09:00–18:00",
    admission: "₪5 published entrance fee",
    tip: "Unlike the gold-domed church of Mary Magdalene, this church is part of the Alexander compound in the Old City.",
    lat: 31.77815,
    lon: 35.230559,
    photo: "/images/jerusalem/churches/alexander-nevsky.webp",
    feature: false,
    photoAlt:
      "Nuns praying inside the Church of St Alexander Nevsky beside religious icons and a crucifix",
    officialUrl: "https://missionrocor.ru/en-contacts",
    officialLabel: "Russian Mission contacts",
    photoSourceUrl:
      "https://commons.wikimedia.org/wiki/File:%D7%A0%D7%96%D7%99%D7%A8%D7%95%D7%AA_%D7%91%D7%9B%D7%A0%D7%A1%D7%99%D7%AA_%D7%90%D7%9C%D7%9B%D7%A1%D7%A0%D7%93%D7%A8.jpg",
  },
  {
    id: "all-nations",
    area: "olives",
    name: "Church of All Nations & Gethsemane",
    tradition: "Roman Catholic · Franciscan",
    description:
      "Also known as the Basilica of the Agony, this church recalls Jesus' prayer before his arrest beside the Garden of Gethsemane.",
    highlight: "Barluzzi's mosaics and the traditional Rock of Agony",
    hours: "Daily 07:30–18:00 Apr–Sep, 07:30–17:00 Oct–Mar, last entry 10 minutes before close",
    admission: "Generally free",
    tip: "The nearby grotto has different visiting hours. Keep voices low inside.",
    lat: 31.7792,
    lon: 35.2396,
    photo: "/images/jerusalem/church-of-all-nations.webp",
    feature: true,
    photoAlt: "Facade of the Church of All Nations beside Gethsemane in Jerusalem",
    officialUrl: "https://www.custodia.org/en/sanctuaries/gethsemane-basilica-agony/",
    officialLabel: "Gethsemane sanctuary information",
  },
  {
    id: "dominus-flevit",
    area: "olives",
    name: "Dominus Flevit Church",
    tradition: "Roman Catholic · Franciscan",
    description:
      "A teardrop-shaped chapel commemorating the Gospel account of Jesus weeping over Jerusalem, with a celebrated framed view across the Old City.",
    highlight: "Altar window overlooking Jerusalem",
    hours: "Mon–Thu and Sat 08:30–17:00, Fri and Sun 08:30–11:50 and 14:00–17:00",
    admission: "Confirm at entrance",
    tip: "The approach is steep and the chapel is on the hillside, not at the top lookout.",
    lat: 31.777981,
    lon: 35.241794,
    photo: "/images/jerusalem/churches/dominus-flevit.webp",
    feature: true,
    photoAlt: "Dominus Flevit chapel on the Mount of Olives",
    officialUrl: "https://www.custodia.org/en/sanctuaries/dominus-flevit/",
    officialLabel: "Franciscan sanctuary information",
  },
  {
    id: "mary-magdalene",
    area: "olives",
    name: "Church of St Mary Magdalene",
    tradition: "Russian Orthodox",
    description:
      "A vivid Russian Orthodox landmark surrounded by greenery, built in the nineteenth century and distinguished by seven golden onion domes.",
    highlight: "Golden domes and icon-filled interior",
    hours: "Tue, Thu and Sat 10:00–12:00",
    admission: "Confirm on arrival",
    tip: "Plan your walk around the church's short morning opening hours.",
    lat: 31.778949,
    lon: 35.240836,
    photo: "/images/jerusalem/mount-of-olives/mary-magdalene-church.webp",
    feature: false,
    photoAlt:
      "Gold onion domes of the Russian Orthodox Church of Mary Magdalene on the Mount of Olives",
    officialUrl: "https://missionrocor.ru/en",
    officialLabel: "Russian Mission information",
  },
  {
    id: "pater-noster",
    area: "olives",
    name: "Church of the Pater Noster",
    tradition: "Roman Catholic · Carmelite",
    description:
      "A convent and cave traditionally linked to Jesus' teaching, with the Lord's Prayer displayed in many languages.",
    highlight: "Lord's Prayer plaques and Eleona cave",
    hours: "Temporary schedule: Tue and Thu 09:00–12:00 (published regular hours differ)",
    admission: "₪12, students ₪10",
    tip: "Check the temporary opening schedule for your visit.",
    lat: 31.778095,
    lon: 35.245078,
    photo: "/images/jerusalem/mount-of-olives/pater-noster.webp",
    feature: false,
    photoAlt: "The Pater Noster Church and convent on the Mount of Olives",
  },
  {
    id: "ascension",
    area: "olives",
    name: "Chapel of the Ascension",
    tradition: "Christian pilgrimage site in a Muslim-administered compound",
    description:
      "A small domed shrine on the Mount of Olives marking the traditional place of Jesus' ascension.",
    highlight: "Octagonal shrine and the traditional footprint",
    hours: "Generally 08:00–17:00",
    admission: "₪10 published entrance fee",
    tip: "This is not the larger Lutheran Ascension Church at Augusta Victoria.",
    lat: 31.778907,
    lon: 35.244986,
    photo: "/images/jerusalem/mount-of-olives/chapel-of-ascension.webp",
    feature: false,
    photoAlt: "Small stone Chapel of the Ascension on the Mount of Olives",
  },
  {
    id: "mary-tomb",
    area: "olives",
    name: "Tomb of the Virgin Mary",
    tradition: "Greek Orthodox, with other Eastern Christian communities",
    description:
      "A subterranean church traditionally associated with Mary's burial, reached by a long descent into a lantern-lit crypt.",
    highlight: "Underground sanctuary and icons",
    hours: "Generally 08:00–18:00",
    admission: "Check at the entrance",
    tip: "Visiting the tomb involves descending and climbing a long staircase.",
    lat: 31.780344,
    lon: 35.239488,
    photo: "/images/jerusalem/churches/tomb-of-virgin-mary.webp",
    feature: false,
    photoAlt:
      "Interior of the traditional Tomb of the Virgin Mary reached by descending stone stairs",
  },
  {
    id: "dormition",
    area: "zion",
    name: "Dormition Abbey",
    tradition: "Roman Catholic · Benedictine",
    description:
      "An imposing basilica connected to the tradition of Mary's Dormition, with a circular sanctuary and distinctive tower.",
    highlight: "Basilica, crypt and tower exterior",
    hours: "Mon–Sat 09:00–17:00, Sun 11:30–17:00 (basilica, special liturgies may alter access)",
    admission: "Check special areas",
    tip: "Prayer and monastery schedules can affect access to the crypt.",
    lat: 31.772097,
    lon: 35.228986,
    photo: "/images/jerusalem/mount-zion/dormition-abbey-and-bell-tower.webp",
    feature: true,
    photoAlt: "Dormition Abbey and its bell tower on Mount Zion, Jerusalem",
    officialUrl: "https://dormitio.net/oeffnungszeiten/",
    officialLabel: "Dormition Abbey opening hours",
  },
  {
    id: "gallicantu",
    area: "zion",
    name: "Church of St Peter in Gallicantu",
    tradition: "Roman Catholic · Assumptionist",
    description:
      "A hillside church recalling Peter's denial of Jesus, with remains and underground spaces interpreted through Christian tradition.",
    highlight: "Mosaics, archaeological spaces and views",
    hours: "Mon–Sat 08:30–17:00, closed Sun, closed 25 Dec and 1 Jan",
    admission: "Check on arrival",
    tip: "Visitors with reduced mobility can use an accessible itinerary along sloping paths, and ask the sanctuary about access and parking. The ancient steps are uneven, and it is uncertain whether Jesus used them.",
    lat: 31.77139,
    lon: 35.23194,
    photo: "/images/jerusalem/mount-zion/st-peter-in-gallicantu.webp",
    feature: false,
    photoAlt: "Church of St Peter in Gallicantu on the slope of Mount Zion",
    officialUrl: "https://www.stpeter-gallicantu.org/Prepare-your-visit.html?lang=en",
    officialLabel: "St Peter official visitor information",
  },
  {
    id: "cenacle",
    area: "zion",
    name: "The Cenacle (Upper Room)",
    tradition: "Historic Christian site · not an active church",
    description:
      "A medieval hall traditionally associated with the Last Supper and Pentecost, close to Dormition Abbey. It is not a church with regular tourist liturgy.",
    highlight: "Gothic-style interior and layered history",
    hours: "Generally 08:00–18:00, closed Yom Kippur",
    admission: "General access normally free",
    tip: "Check visiting and group prayer arrangements for the Upper Room separately from Dormition Abbey.",
    lat: 31.771719,
    lon: 35.229238,
    photo: "/images/jerusalem/mount-zion/cenacle-upper-room.webp",
    feature: false,
    photoAlt: "Stone interior of the traditional Cenacle or Upper Room on Mount Zion",
  },
  {
    id: "visitation",
    area: "karem",
    name: "Church of the Visitation",
    tradition: "Roman Catholic · Franciscan",
    description:
      "A hillside church commemorating Mary's visit to Elizabeth, with the Magnificat displayed in many languages.",
    highlight: "Magnificat inscriptions and painted interiors",
    hours: "08:00–11:45, 14:30–18:00 summer / until 17:00 winter",
    admission: "Generally free",
    tip: "The uphill approach includes steps, so allow extra time.",
    lat: 31.76444,
    lon: 35.15778,
    photo: "/images/jerusalem/church-of-visitation.webp",
    feature: true,
    photoAlt: "Church of the Visitation on the hillside in Ein Karem, Jerusalem",
    officialUrl: "https://www.custodia.org/en/sanctuaries/ain-karem-visitation/",
    officialLabel: "Franciscan sanctuary information",
  },
  {
    id: "john-baptist",
    area: "karem",
    name: "Church of St John the Baptist",
    tradition: "Roman Catholic · Franciscan",
    description:
      "The traditional birthplace of John the Baptist, with a richly decorated church and grotto in the heart of Ein Karem.",
    highlight: "Traditional birth grotto and decorative tilework",
    hours:
      "08:00–12:00 and 14:00–18:00 summer / until 17:00 winter, Sunday from 09:00, last entry 15 minutes early",
    admission: "Generally free",
    tip: "To visit both churches, allow time for the uphill walk to the Visitation and plan around its midday closure.",
    lat: 31.76806,
    lon: 35.16306,
    photo: "/images/jerusalem/churches/st-john-baptist-ein-karem.webp",
    feature: false,
    photoAlt: "Church of St John the Baptist in Ein Karem, Jerusalem",
    officialUrl: "https://www.custodia.org/en/sanctuaries/ain-karem-saint-john-the-baptist/",
    officialLabel: "Franciscan sanctuary information",
  },
];
export const churchesSourceUrl = "https://www.cicts.org/our-services/";
