(() => {
  const month = Number(new Intl.DateTimeFormat("en-US", {
    month: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(new Date()));
  const season = month >= 3 && month <= 5
    ? "spring"
    : month >= 6 && month <= 8
      ? "summer"
      : month >= 9 && month <= 11
        ? "autumn"
        : "winter";
  const seasons = {
    winter: {
      photo: "photo-1519681393784-d120267933ba",
      alt: "Snow-covered mountains in Gulmarg, Kashmir",
      themeColor: "#f1f5f6"
    },
    spring: {
      photo: "photo-1566837497312-7be7830ae9b1",
      alt: "Spring tulip gardens in Srinagar, Kashmir",
      themeColor: "#f6f7ed"
    },
    summer: {
      photo: "photo-1501785888041-af3ef285b470",
      alt: "A mountain lake in Kashmir during summer",
      themeColor: "#f6f5ef"
    },
    autumn: {
      photo: "photo-1470770841072-f978cf4d019e",
      alt: "A misty mountain valley in Kashmir during autumn",
      themeColor: "#f6f0e7"
    }
  }[season];
  const previewImage = `https://images.unsplash.com/${seasons.photo}?auto=format&fit=crop&w=1200&h=630&q=80`;
  const preload = document.createElement("link");
  preload.rel = "preload";
  preload.as = "image";
  preload.href = `https://images.unsplash.com/${seasons.photo}?auto=format&fit=crop&w=1600&q=75`;
  preload.fetchPriority = "high";
  document.head.append(preload);
  document.documentElement.dataset.season = season;
  document.querySelector('meta[name="theme-color"]').content = seasons.themeColor;
  document.querySelector('meta[property="og:image"]').content = previewImage;
  document.querySelector('meta[property="og:image:alt"]').content = seasons.alt;
  document.querySelector('meta[name="twitter:image"]').content = previewImage;
  document.querySelector('meta[name="twitter:image:alt"]').content = seasons.alt;
  const schema = document.querySelector('script[type="application/ld+json"]');
  if (schema) {
    const structuredData = JSON.parse(schema.textContent);
    structuredData.image = previewImage;
    schema.textContent = JSON.stringify(structuredData, null, 2);
  }
})();
