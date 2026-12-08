// GaWC's classifications of world cities (the Globalization and World Cities Research Network, Loughborough University), from its
// first roster (1998 data) to its latest (2026): every city at Beta- or above, by category, as GaWC writes its name. CHRONIA draws
// each as a large city (tier 1) from the edition's year until the next edition's (Noah, 8 December 2026: "in the modern day, ever
// since global cities ranking have been published, make all cities that are at least beta rank treated as large cities on the map
// ... for that respective year that they are at least a beta rank city"). tools/build-gawc.mjs writes data/gawc.json from this.
//
// Sources: GaWC, "The World According to GaWC" 2000 to 2026 (gawc.lboro.ac.uk/gawc-worlds/the-world-according-to-gawc/world-cities-
// <year>/, read 8 December 2026; the counts of 2024 checked against Loughborough University's press release of October 2024), and
// for 1998 Beaverstock, Smith, and Taylor, "A roster of world cities", Cities 16 (6), 1999 (GaWC Research Bulletin 5): its ten Alpha
// (12 to 10 points) and ten Beta (9 to 7) cities, which had no plus or minus grades. The roster of 1998 used simpler measures than the
// editions from 2000, as GaWC notes, so its Beta is not strictly the same rank.
export const GAWC = {
  1998: {
    "Alpha": ["London", "New York", "Paris", "Tokyo", "Chicago", "Frankfurt", "Hong Kong", "Los Angeles", "Milan", "Singapore"],
    "Beta": ["San Francisco", "Sydney", "Toronto", "Zurich", "Brussels", "Madrid", "Mexico City", "Sao Paulo", "Moscow", "Seoul"]
  },
  2000: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Paris", "Tokyo", "Singapore"],
    "Alpha": ["Chicago", "Milan", "Los Angeles", "Toronto", "Madrid", "Amsterdam", "Sydney", "Frankfurt", "Brussels", "Sao Paulo", "San Francisco"],
    "Alpha-": ["Mexico City", "Zurich", "Taipei", "Mumbai", "Jakarta", "Buenos Aires", "Melbourne", "Miami", "Kuala Lumpur", "Stockholm", "Bangkok", "Prague", "Dublin", "Shanghai", "Barcelona", "Atlanta"],
    "Beta+": ["Moscow", "Istanbul", "Beijing", "Washington DC", "Auckland", "Warsaw", "Vienna", "Seoul", "Lisbon", "Johannesburg", "Copenhagen", "Budapest", "Manila"],
    "Beta": ["Montreal", "Hamburg", "Munich", "Düsseldorf", "Berlin", "New Delhi", "Rome", "Dubai", "Bogota", "Athens", "Santiago", "Caracas", "Cairo", "Boston"],
    "Beta-": ["Dallas", "Houston", "Luxembourg", "Beirut", "Vancouver", "Oslo", "Geneva", "Seattle"]
  },
  2004: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Paris", "Tokyo", "Singapore"],
    "Alpha": ["Toronto", "Chicago", "Madrid", "Frankfurt", "Milan", "Amsterdam", "Brussels", "Sao Paulo", "Los Angeles", "Zurich", "Sydney"],
    "Alpha-": ["Mexico City", "Kuala Lumpur", "Buenos Aires", "San Francisco", "Beijing", "Shanghai", "Seoul", "Taipei", "Melbourne", "Bangkok", "Jakarta", "Dublin", "Munich", "Warsaw", "Stockholm", "Mumbai", "Miami", "Budapest"],
    "Beta+": ["Santiago", "Moscow", "Prague", "Vienna", "Düsseldorf", "Barcelona", "Johannesburg", "Hamburg", "Berlin"],
    "Beta": ["Washington DC", "Luxembourg", "Atlanta", "Istanbul", "Athens", "Montreal", "Dubai", "Bogota", "Rome", "Lisbon", "Cairo"],
    "Beta-": ["Caracas", "Dallas", "Auckland", "Vancouver", "Geneva", "New Delhi", "Boston", "Houston", "Rio de Janeiro"]
  },
  2008: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Paris", "Singapore", "Tokyo", "Sydney", "Milan", "Shanghai", "Beijing"],
    "Alpha": ["Madrid", "Moscow", "Seoul", "Toronto", "Brussels", "Buenos Aires", "Mumbai", "Kuala Lumpur", "Chicago"],
    "Alpha-": ["Warsaw", "Sao Paulo", "Zurich", "Amsterdam", "Mexico City", "Jakarta", "Dublin", "Bangkok", "Taipei", "Istanbul", "Rome", "Lisbon", "Frankfurt", "Stockholm", "Prague", "Vienna", "Budapest", "Athens", "Caracas", "Los Angeles", "Auckland", "Santiago"],
    "Beta+": ["Washington DC", "Melbourne", "Johannesburg", "Atlanta", "Barcelona", "San Francisco", "Manila", "Bogota", "Tel Aviv", "New Delhi", "Dubai", "Bucharest"],
    "Beta": ["Oslo", "Berlin", "Helsinki", "Geneva", "Copenhagen", "Riyadh", "Hamburg", "Cairo", "Luxembourg", "Bangalore", "Dallas", "Kuwait", "Boston"],
    "Beta-": ["Munich", "Jeddah", "Miami", "Lima", "Kiev", "Houston", "Guangzhou", "Beirut", "Karachi", "Düsseldorf", "Sofia", "Montevideo", "Nicosia", "Rio de Janeiro", "Ho Chi Minh City"]
  },
  2010: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Paris", "Singapore", "Tokyo", "Shanghai", "Chicago", "Dubai", "Sydney"],
    "Alpha": ["Milan", "Beijing", "Toronto", "Sao Paulo", "Madrid", "Mumbai", "Los Angeles", "Moscow", "Frankfurt", "Mexico City", "Amsterdam", "Buenos Aires", "Kuala Lumpur", "Seoul", "Brussels", "Jakarta", "San Francisco", "Washington DC"],
    "Alpha-": ["Miami", "Dublin", "Melbourne", "Zurich", "New Delhi", "Munich", "Istanbul", "Boston", "Warsaw", "Dallas", "Vienna", "Atlanta", "Barcelona", "Bangkok", "Taipei", "Santiago", "Lisbon", "Philadelphia", "Johannesburg"],
    "Beta+": ["Düsseldorf", "Stockholm", "Prague", "Montreal", "Rome", "Hamburg", "Manila", "Houston", "Berlin", "Athens", "Tel Aviv", "Bangalore", "Copenhagen", "Cairo", "Bogota", "Vancouver"],
    "Beta": ["Budapest", "Beirut", "Luxembourg", "Guangzhou", "Seattle", "Caracas", "Ho Chi Minh City", "Auckland", "Oslo", "Kiev", "Chennai", "Bucharest", "Manchester", "Karachi", "Lima", "Cape Town", "Riyadh", "Montevideo", "Minneapolis"],
    "Beta-": ["Abu Dhabi", "Nicosia", "Birmingham (UK)", "Rio de Janeiro", "Brisbane", "Geneva", "Calcutta", "Detroit", "Denver", "Monterrey", "Bratislava", "Port Louis", "Casablanca", "Manama", "Stuttgart", "Sofia", "Cologne", "St Louis", "Helsinki", "Panama City", "San Diego", "Lagos", "Perth", "Shenzhen", "Cleveland", "San Juan", "Calgary", "Guatemala City", "Osaka"]
  },
  2012: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Paris", "Singapore", "Shanghai", "Tokyo", "Beijing", "Sydney", "Dubai"],
    "Alpha": ["Chicago", "Mumbai", "Milan", "Moscow", "Sao Paulo", "Frankfurt", "Toronto", "Los Angeles", "Madrid", "Mexico City", "Amsterdam", "Kuala Lumpur", "Brussels"],
    "Alpha-": ["Seoul", "Johannesburg", "Buenos Aires", "Vienna", "San Francisco", "Istanbul", "Jakarta", "Zurich", "Warsaw", "Washington DC", "Melbourne", "New Delhi", "Miami", "Barcelona", "Bangkok", "Boston", "Dublin", "Taipei", "Munich", "Stockholm", "Prague", "Atlanta"],
    "Beta+": ["Bangalore", "Lisbon", "Copenhagen", "Santiago", "Guangzhou", "Rome", "Cairo", "Dallas", "Hamburg", "Düsseldorf", "Athens", "Manila", "Montreal", "Philadelphia", "Tel Aviv", "Lima", "Budapest", "Berlin", "Cape Town", "Luxembourg", "Houston", "Kiev", "Bucharest", "Beirut"],
    "Beta": ["Ho Chi Minh City", "Bogota", "Auckland", "Montevideo", "Caracas", "Riyadh", "Vancouver", "Chennai", "Manchester", "Oslo", "Brisbane", "Helsinki", "Karachi", "Doha", "Casablanca", "Stuttgart", "Rio de Janeiro", "Geneva"],
    "Beta-": ["Guatemala City", "Lyon", "Panama City", "San José (Costa Rica)", "Bratislava", "Minneapolis", "Tunis", "Nairobi", "Cleveland", "Lagos", "Abu Dhabi", "Seattle", "Hanoi", "Sofia", "Riga", "Port Louis", "Detroit", "Calgary", "Denver", "Perth", "Calcutta", "San Diego", "Amman", "Antwerp", "Manama", "Birmingham (UK)", "Nicosia", "Quito", "Rotterdam", "Belgrade", "Monterrey", "Almaty", "Shenzhen", "Kuwait City", "Hyderabad", "Edinburgh"]
  },
  2016: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Singapore", "Hong Kong", "Paris", "Beijing", "Tokyo", "Dubai", "Shanghai"],
    "Alpha": ["Sydney", "Sao Paulo", "Milan", "Chicago", "Mexico City", "Mumbai", "Moscow", "Frankfurt", "Madrid", "Warsaw", "Johannesburg", "Toronto", "Seoul", "Istanbul", "Kuala Lumpur", "Jakarta", "Amsterdam", "Brussels", "Los Angeles"],
    "Alpha-": ["Dublin", "Melbourne", "Washington DC", "New Delhi", "Bangkok", "Zurich", "Vienna", "Taipei", "Buenos Aires", "Stockholm", "San Francisco", "Guangzhou", "Manila", "Bogota", "Miami", "Luxembourg", "Riyadh", "Santiago", "Barcelona", "Tel Aviv", "Lisbon"],
    "Beta+": ["Prague", "Ho Chi Minh City", "Boston", "Copenhagen", "Düsseldorf", "Athens", "Munich", "Atlanta", "Bucharest", "Helsinki", "Budapest", "Kiev", "Hamburg", "Bangalore", "Rome", "Oslo", "Dallas", "Cairo", "Houston", "Lima", "Lagos", "Caracas", "Auckland", "Cape Town"],
    "Beta": ["Doha", "Karachi", "Nicosia", "Geneva", "Montevideo", "Berlin", "Montreal", "Abu Dhabi", "Casablanca", "Philadelphia", "Vancouver", "Shenzhen", "Sofia", "Perth", "Hanoi", "Beirut", "Brisbane", "Bratislava", "Manama"],
    "Beta-": ["Port Louis", "Minneapolis", "Chennai", "Stuttgart", "Santo Domingo", "Rio de Janeiro", "Kuwait City", "Chengdu", "Panama City", "Denver", "Lahore", "Jeddah", "Tunis", "Quito", "Belgrade", "Seattle", "Manchester", "Guatemala City", "Lyon", "San José (Costa Rica)", "Tianjin", "Calgary", "Amman", "San Juan", "San Salvador", "Antwerp", "Zagreb", "Calcutta", "Tallinn", "St Louis", "Monterrey", "Hyderabad", "Edinburgh", "San Diego", "Cologne", "Rotterdam", "Dhaka", "Islamabad"]
  },
  2018: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Beijing", "Singapore", "Shanghai", "Sydney", "Paris", "Dubai", "Tokyo"],
    "Alpha": ["Milan", "Chicago", "Moscow", "Toronto", "Sao Paulo", "Frankfurt", "Los Angeles", "Madrid", "Mexico City", "Kuala Lumpur", "Seoul", "Jakarta", "Mumbai", "Miami", "Brussels", "Taipei", "Guangzhou", "Buenos Aires", "Zurich", "Warsaw", "Istanbul", "Bangkok", "Melbourne"],
    "Alpha-": ["Amsterdam", "Stockholm", "San Francisco", "New Delhi", "Santiago", "Johannesburg", "Dublin", "Vienna", "Montreal", "Lisbon", "Barcelona", "Luxembourg", "Bogota", "Manila", "Washington DC", "Prague", "Munich", "Rome", "Riyadh", "Budapest", "Houston", "Shenzhen"],
    "Beta+": ["Ho Chi Minh City", "Boston", "Cairo", "Hamburg", "Düsseldorf", "Tel Aviv", "Atlanta", "Athens", "Doha", "Lima", "Bangalore", "Dallas", "Copenhagen", "Hanoi", "Perth", "Chengdu", "Bucharest", "Auckland", "Vancouver", "Hangzhou"],
    "Beta": ["Oslo", "Berlin", "Chennai", "Brisbane", "Casablanca", "Kiev", "Rio de Janeiro", "Lagos", "Montevideo", "Abu Dhabi", "Tianjin", "Beirut", "Nairobi", "Caracas", "Manama", "Sofia", "Philadelphia", "Karachi", "Nanjing", "Wuhan", "Zagreb", "Calgary", "Kuwait City", "Denver", "Minneapolis", "Cape Town"],
    "Beta-": ["Stuttgart", "Tunis", "Geneva", "Chongqing", "Almaty", "Helsinki", "Panama City", "Nicosia", "Belgrade", "Seattle", "Suzhou", "Port Louis", "Monterrey", "Bratislava", "Manchester", "San José (CR)", "Dalian", "Dhaka", "Jeddah", "Xiamen", "Changsha", "San Salvador", "Quito", "San Juan", "Shenyang", "Qingdao", "Kampala", "Birmingham (UK)", "Edinburgh", "George Town (Cayman Islands)", "Jinan", "Lyon", "Antwerp", "Valencia (Spain)"]
  },
  2020: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Singapore", "Shanghai", "Beijing", "Dubai", "Paris", "Tokyo"],
    "Alpha": ["Sydney", "Los Angeles", "Toronto", "Mumbai", "Amsterdam", "Milan", "Frankfurt", "Mexico City", "Sao Paulo", "Chicago", "Kuala Lumpur", "Madrid", "Moscow", "Jakarta", "Brussels"],
    "Alpha-": ["Warsaw", "Seoul", "Johannesburg", "Zurich", "Melbourne", "Istanbul", "Bangkok", "Stockholm", "Vienna", "Guangzhou", "Dublin", "Taipei", "Buenos Aires", "San Francisco", "Luxembourg", "Montreal", "Munich", "Delhi", "Santiago", "Boston", "Manila", "Shenzhen", "Riyadh", "Lisbon", "Prague", "Bangalore"],
    "Beta+": ["Washington DC", "Dallas", "Bogota", "Miami", "Rome", "Hamburg", "Houston", "Berlin", "Chengdu", "Düsseldorf", "Tel Aviv", "Barcelona", "Budapest", "Doha", "Lima", "Copenhagen", "Atlanta", "Bucharest", "Vancouver", "Brisbane", "Cairo", "Beirut", "Auckland"],
    "Beta": ["Ho Chi Minh City", "Athens", "Denver", "Tianjin", "Abu Dhabi", "Perth", "Casablanca", "Kiev", "Montevideo", "Oslo", "Helsinki", "Chennai", "Hanoi", "Nanjing", "Philadelphia", "Cape Town", "Hangzhou", "Nairobi", "Seattle", "Manama", "Karachi", "Rio de Janeiro", "Chongqing", "Panama City"],
    "Beta-": ["Wuhan", "Manchester", "Geneva", "Osaka", "Stuttgart", "Belgrade", "Calgary", "Monterrey", "Kuwait City", "Caracas", "Changsha", "Bratislava", "Sofia", "San José (Costa Rica)", "Zagreb", "Dhaka", "Xiamen", "Tampa", "Zhengzhou", "Tunis", "Almaty", "Shenyang", "Lyon", "Minneapolis", "Nicosia", "San Diego", "Amman", "Xi'an", "Guatemala City", "Dalian", "St Petersburg", "Lagos", "Quito", "Jinan", "San Salvador", "Kampala", "George Town (Cayman Islands)", "Muscat", "Detroit", "Edinburgh", "Jeddah", "Hyderabad (India)", "Lahore", "Austin"]
  },
  2022: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Beijing", "Shanghai", "Dubai", "Singapore", "Paris", "Tokyo"],
    "Alpha": ["Milan", "Sydney", "Los Angeles", "Sao Paulo", "Mumbai", "Chicago", "Frankfurt", "Madrid", "Toronto", "Warsaw", "Mexico City", "Kuala Lumpur", "Amsterdam", "Istanbul", "Jakarta", "Seoul", "Luxembourg", "Brussels"],
    "Alpha-": ["Buenos Aires", "Taipei", "Johannesburg", "Bogota", "Stockholm", "Zurich", "Guangzhou", "Melbourne", "Vienna", "Lisbon", "Riyadh", "Bangkok", "Dublin", "Shenzhen", "Washington DC", "Prague", "Munich", "Santiago", "San Francisco", "Manila", "Berlin", "Tel Aviv", "Boston", "New Delhi", "Ho Chi Minh City"],
    "Beta+": ["Auckland", "Dallas", "Hamburg", "Barcelona", "Lima", "Cairo", "Athens", "Düsseldorf", "Doha", "Miami", "Houston", "Montreal", "Copenhagen", "Budapest", "Rome", "Kiev", "Atlanta (GA)", "Casablanca", "Chengdu", "Bucharest", "Hangzhou", "Tianjin", "Nairobi", "Montevideo", "Hanoi"],
    "Beta": ["Brisbane", "Bangalore", "Perth", "Helsinki", "Beirut", "Vancouver", "Manama", "Nanjing", "Lagos", "Abu Dhabi", "Cape Town", "Rio de Janeiro", "Denver", "Jinan", "San José (Costa Rica)", "Chongqing", "Seattle", "Sofia", "Geneva", "Dhaka", "Caracas", "Panama City", "Karachi", "Almaty", "Bratislava"],
    "Beta-": ["Belgrade", "Kuwait City", "Xiamen", "Quito", "Nicosia", "Tunis", "Oslo", "Wuhan", "Stuttgart", "Changsha", "Shenyang", "Philadelphia", "Zagreb", "Calgary", "Dalian"]
  },
  2024: {
    "Alpha++": ["London", "New York"],
    "Alpha+": ["Hong Kong", "Beijing", "Singapore", "Shanghai", "Paris", "Dubai", "Tokyo", "Sydney"],
    "Alpha": ["Seoul", "Milan", "Toronto", "Frankfurt", "Chicago", "Jakarta", "Sao Paulo", "Mexico City", "Mumbai", "Madrid", "Warsaw", "Guangzhou", "Istanbul", "Amsterdam", "Bangkok", "Los Angeles", "Kuala Lumpur"],
    "Alpha-": ["Luxembourg", "Taipei", "Shenzhen", "Brussels", "Zurich", "Buenos Aires", "Melbourne", "San Francisco", "Riyadh", "Santiago", "Düsseldorf", "Stockholm", "Washington DC", "Vienna", "Lisbon", "Munich", "Dublin", "Houston", "Berlin", "Johannesburg", "Boston", "New Delhi"],
    "Beta+": ["Bogota", "Ho Chi Minh City", "Rome", "Bangalore", "Budapest", "Athens", "Hamburg", "Doha", "Chengdu", "Miami", "Tianjin", "Dallas", "Atlanta (GA)", "Auckland", "Barcelona", "Hangzhou", "Bucharest", "Lima", "Montreal", "Prague"],
    "Beta": ["Chongqing", "Tel Aviv", "Brisbane", "Cairo", "Hanoi", "Nanjing", "Oslo", "Perth", "Abu Dhabi", "Copenhagen", "Manama", "Wuhan", "Manila", "Xiamen", "Nairobi", "Kiev", "Geneva", "Jinan", "Calgary", "Zhengzhou", "Shenyang", "Dalian", "Suzhou"],
    "Beta-": ["Qingdao", "Casablanca", "Changsha", "Beirut", "Port Louis", "Denver", "Lagos", "Belgrade", "Montevideo", "Vancouver", "Seattle", "Manchester", "Sofia", "Bratislava", "Rio de Janeiro", "Lyon", "Xi'an", "Helsinki", "Kunming", "Zagreb", "Nicosia", "Karachi", "Caracas", "Hefei", "Stuttgart", "Panama City", "Chennai", "Philadelphia"]
  },
  2026: {
    "Alpha++": ["London"],
    "Alpha+": ["New York", "Hong Kong", "Singapore", "Beijing", "Shanghai", "Paris", "Tokyo", "Dubai", "Sydney"],
    "Alpha": ["Toronto", "Frankfurt", "Sao Paulo", "Mumbai", "Milan", "Seoul", "Jakarta", "Mexico City", "Warsaw", "Madrid", "Luxembourg", "Chicago", "Amsterdam", "Guangzhou", "Los Angeles", "Brussels", "Kuala Lumpur", "Bangkok"],
    "Alpha-": ["Istanbul", "San Francisco", "Zurich", "Taipei", "Riyadh", "Shenzhen", "Munich", "Buenos Aires", "Melbourne", "Stockholm", "Santiago", "Dublin", "Berlin", "New Delhi", "Houston", "Boston", "Bangalore", "Washington DC", "Doha", "Lisbon"],
    "Beta+": ["Ho Chi Minh City", "Vienna", "Düsseldorf", "Bogota", "Lima", "Miami", "Johannesburg", "Rome", "Manila", "Hamburg", "Prague", "Chengdu", "Hangzhou", "Budapest", "Dallas", "Abu Dhabi", "Tianjin", "Montreal", "Barcelona", "Bucharest", "Athens"],
    "Beta": ["Perth", "Hanoi", "Atlanta", "Auckland", "Nanjing", "Cairo", "Copenhagen", "Chennai", "Brisbane", "Chongqing", "Hyderabad", "Nairobi", "Wuhan", "Suzhou", "Geneva", "Vancouver", "Karachi", "Xi'an", "Denver", "Manama", "Beirut", "Tel Aviv", "Shenyang", "Seattle", "Xiamen", "Oslo"],
    "Beta-": ["Montevideo", "Casablanca", "Manchester", "Zhengzhou", "Calgary", "Jinan", "Belgrade", "Kuwait City", "Changsha", "Bratislava", "Lagos", "Rio de Janeiro", "Hefei", "Tunis", "Zagreb", "Philadelphia", "Kunming", "Kiev", "Port Louis", "Stuttgart", "Dalian", "Dhaka", "Sofia", "Nicosia", "Phnom Penh", "Osaka", "Qingdao", "Lahore"]
  }
};

// GaWC's names that are not CHRONIA's (its name, or one of its names by date), or that more than one city bears: the city's id in
// data/cities-dated.json or cities-dated-minor.json. null: a city CHRONIA does not have (George Town, the Cayman Islands' capital,
// Beta- in 2018 and 2020).
export const GAWC_CITY = {
  "Atlanta (GA)": "atlanta", "Bangalore": "bengaluru", "Barcelona": "barcelona", "Birmingham (UK)": "birmingham", "Calcutta": "kolkata",
  "Delhi": "delhi", "New Delhi": "delhi", "Frankfurt": "frankfurt-am-main", "George Town (Cayman Islands)": null, "Hyderabad": "hyderabad",
  "Hyderabad (India)": "hyderabad", "Kiev": "kyiv", "Kuwait": "kuwait-city", "London": "london", "Los Angeles": "los-angeles",
  "Manchester": "manchester", "Perth": "perth", "Philadelphia": "philadelphia", "San José (CR)": "san-jose", "San José (Costa Rica)": "san-jose",
  "San Juan": "san-juan", "St Petersburg": "saint-petersburg", "Sydney": "sydney", "Valencia (Spain)": "valencia", "Washington DC": "washington"
};

// At least Beta- in an edition: every category of the editions from 2000, and both of 1998's.
export const gawcBeta = (y) => Object.values(GAWC[y]).flat();
