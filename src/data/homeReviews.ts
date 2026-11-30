import gloryNaimanPhoto from "@/assets/testimonials/glory-naiman.webp";
import billyGorePhoto from "@/assets/testimonials/billy-gore.webp";
import markWeiglerPhoto from "@/assets/testimonials/mark-weigler.webp";
import jimJillLustigPhoto from "@/assets/testimonials/jim-jill-lustig.webp";

/** A one-time editorial snapshot, not an automatic Tripadvisor integration. */
export const tripadvisorProfileUrl =
  "https://www.tripadvisor.com/Attraction_Review-g293984-d14803612-Reviews-Moshe_Barak-Tel_Aviv_Tel_Aviv_District.html";
export const tripadvisorSnapshot = { rating: 5, reviewCount: 11, checkedAt: "2026-10-18" } as const;

/**
 * Full review text supplied by the site owner, in the original wording.
 * Cards visually truncate the text; the source link opens Tripadvisor.
 * Preserve the previous rating metadata where available; null means not supplied.
 */
export const tripadvisorReviews = [
  {
    author: "Kaye L",
    avatarColor: "#1D4ED8",
    title: "Reliable and fair private transportation in Israel",
    period: "Aug 2025",
    rating: 5,
    body:
      "My wife and I have been using Moshe for many years. He has always been on time and makes the process of finding him when we land at Ben Gurion airport easy. He drives very well and safely. His prices are very fair and very clear and can be paid with shekels or dollars.\nOn our most recent trip, I had to change my flight, which landed at 3:50 a.m., and Moshe graciously accommodated the change without any difficulty.\nI can recommend him highly.",
  },
  {
    author: "Marc",
    avatarColor: "#047857",
    title: "Strongest recommendation!",
    period: "Aug 2024",
    rating: 5,
    body:
      "Moshe Barak has picked us up from the airport for many many years, always reliable and super friendly!\nWe can count on him day and night, also he offers trips around the country. I can't think of a nicer, more pleasant person to travel with - he knows so much about the country. Marc & Charles",
  },
  {
    author: "Lilach T",
    avatarColor: "#9333EA",
    title: "Excellent Service, Reliable, Friendly, and Stress-Free!",
    period: "Jul 2025",
    rating: 5,
    body:
      "I used Moshe’s taxi service during my recent trip to Israel and was really happy with the experience. He was on time, easy to communicate with, and very professional throughout. I felt completely safe and taken care of, which made a big difference while traveling. It was clear he genuinely cares about his clients and takes pride in what he does. Everything went smoothly, and I really appreciated the reliable and friendly service.",
  },
  {
    author: "Yaniv B",
    avatarColor: "#B45309",
    title: "Moshe Barak is My No. 1 Choice in Israel – Every Single Trip",
    period: "May 2025",
    rating: 5,
    body:
      "I’ve been traveling to Israel several times a year, and every time, I rely on Moshe for all my transportation and travel needs. From airport pickups to full-day tours, he’s consistently professional, punctual, and incredibly kind. His car is spotless, his driving is safe, and his knowledge of the country is unmatched. I wouldn’t trust anyone else. Moshe is more than a driver - he’s become a friend. For the best transportation service in Israel, book him. You won’t regret it.",
  },
  {
    author: "david",
    avatarColor: "#0E7490",
    title: "Excellent driver for private day trips!",
    period: "Apr 2025",
    rating: 5,
    body:
      "Moshe was and is an excellent driver and very helpful for a private day tour. I greatly enjoyed my visit in israel, and especially exploring Mount Tabor.",
  },
  {
    author: "Janet",
    avatarColor: "#BE185D",
    title: "Such good service - we used it twice!",
    period: "May 2025",
    rating: 5,
    body:
      "I used Moshe's taxi service for transfer from Ben Gurion to Jerusalem with 12 friends on Shabbat. The service was easy to coordinate and reasonably priced. It was such a good experience we also used his service to return to the airport after our time in Jerusalem. I highly recommend Moshe and his crew!",
  },
  {
    author: "Wendy S",
    avatarColor: "#B91C1C",
    title: "Couldn't ask for better service",
    period: "May 2025",
    rating: null,
    body:
      "Moshe was so patient with me and my never ending questions! He helped me navigate the airport and getting money as well as my Rav Kav. Sadly he was not able to pick me up at the airport due to road closures from earlier missile. I was provided with timely communication which I really appreciated. I was picked up at my vrbo in Jerusalem and taken to the airport for my return trip with fabulous communication and timely service. I highly recommend Moshe and will save his contact info for future use.",
  },
  {
    author: "Moroszka",
    avatarColor: "#4338CA",
    title: "Best choice in Israel",
    period: "Apr 2019",
    rating: null,
    body:
      "I had to travel fast and safely from Gilboa to tel Aviv in the time of shabat. Ordering trip with Moshe Barack was a really good choice. He is professional, showed up before time, drived well and answered all my questions about Israel. It was good trip together, I can recomend his service.",
  },
  {
    author: "613Visit",
    avatarColor: "#4D7C0F",
    title: "Brilliant, organised and highly reliable driver",
    period: "Jan 2019",
    rating: null,
    body:
      "Moshe Barak met us promptly every time we arranged a pick-up to various destinations during our trip. He was friendly and reasonably priced. Above all, he is a safe and calm driver.",
  },
  {
    author: "X2550CNjohn",
    avatarColor: "#475569",
    title: "Best value private driver for Israel tours.",
    period: "Mar 2018",
    rating: null,
    body:
      "Moshe Barak 's tour of Northern Israel was the highlight of my holiday, and I cannot recommend him highly enough to anyone who wants a safe, experienced driver to transport them around the country. Hiring a car with a driver is hugely expensive in Israel, but Moshe's rates were incredible value compared to every other company I contacted. Arranging the tour was easy; regular replies to e-mail queries with clear quotes for each itinerary suggested, and incredibly flexible in accommodating my requirements. If it's physically possible, this guy will arrange it.\n\nPlease note that this is a driver only service; door to door service between hotels, tourist sites and the like, with some friendly chat but no detailed information. However, the joy of being able to choose one's own itinerary, stay at each venue for exactly how long one desired, and even alter the route during the day to include an extra stop was such a joy: no tiresome tour guide, unwieldy group or enforced stops at shopping venues. Like having your own car, but with a superb chauffer to take away all worries about driving in an unfamiliar country. Moshe Barak was brilliant.",
  },
] as const;

/** Original testimonials paired with the photographs published alongside them. */
export const customerTestimonials = [
  {
    author: "Glory Naiman",
    location: "United Kingdom",
    photo: gloryNaimanPhoto,
    quote:
      "Dear Moshe, our day tour with you was filled with emotion and enjoyment and we would once again like to thank you for all your help and efforts. Rest assured we will pass your card on to many of our friends and hope they will use your services.",
  },
  {
    author: "Billy Gore",
    location: "Australia",
    photo: billyGorePhoto,
    quote:
      "Dear Moshe, we are now back in Australia after a very enjoyable stay in Jerusalem. We would like to thank you for your excellent private taxi service when we visited Israel. We would have no hesitation in recommending your taxi service to our friends.",
  },
  {
    author: "Mark Weigler",
    location: "New Zealand",
    photo: markWeiglerPhoto,
    quote:
      "Thank you so much, Moshe. Your wonderful character and the professionalism you consistently exhibit are truly appreciated. Hearing that my daughter found you wonderful as well only reaffirms what a positive impact you’ve had. Thanks once again for everything.",
  },
  {
    author: "Jim & Jill Lustig",
    location: "United States",
    photo: jimJillLustigPhoto,
    quote:
      "Hi Moshe, I wanted to thank you again for everything you did for us. Your efforts truly made a good trip into an absolutely fantastic experience. If you ever travel to our part of the world, we would love to welcome you and catch up in person. All the best!",
  },
] as const;
