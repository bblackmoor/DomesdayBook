function kingdomName()
{
  var sKingdom = document.formDomesday.kingdom_name.value;
  document.formDomesday.kingdom_001.value = sKingdom;
  document.formDomesday.kingdom_002.value = sKingdom;
  if (document.formDomesday.kingdom_003)
  {
    document.formDomesday.kingdom_003.value = sKingdom;
  }
  document.formDomesday.kingdom_004.value = sKingdom;
  document.formDomesday.kingdom_005.value = sKingdom;
  document.formDomesday.kingdom_006.value = sKingdom;
  document.formDomesday.kingdom_007.value = sKingdom;
}

const squareKilometersPerSquareMile = 2.589988110336;
const minimumTownPopulation = 1000;
const minimumCityPopulation = 8000;
const minimumBigCityPopulation = 12000;
let kingdomRollSeed = null;
let extraUniversityRoll = null;
let hasDensityOverride = false;
let settlementRollSeed = null;

function seededRandom(seed)
{
  // Replay the same dice on ordinary edits. Each reroll starts a new sequence.
  return function ()
  {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function rollDice(random, count, sides)
{
  let total = 0;
  for (let die = 0; die < count; die++)
  {
    total += 1 + Math.floor(random() * sides);
  }
  return total;
}

function parseNumericInput(value)
{
  const text = String(value).trim();
  const groupedDecimal = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?$/;
  return Number(groupedDecimal.test(text) ? text.replace(/,/g, "") : text);
}

function nonnegativeNumber(value)
{
  const number = parseNumericInput(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function roundTo(value, places)
{
  return Number(value.toFixed(places));
}

const resultNumberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function formatResult(value)
{
  return Number.isFinite(value) ? resultNumberFormat.format(value) : value;
}

function hexareaCalc()
{
  const form = document.formDomesday;
  const width = nonnegativeNumber(form.hexwidth_km.value);
  const hexArea = Math.sqrt(3) / 2 * width ** 2;
  const landArea = nonnegativeNumber(form.kingdomarea_km2.value);
  const hexCount = hexArea > 0 ? landArea / hexArea : 0;
  form.hexarea_km2.value = formatResult(Number.isFinite(hexArea) ? roundTo(hexArea, 2) : 0);
  form.kingdomhexes.value = formatResult(Number.isFinite(hexCount) ? roundTo(hexCount, hexCount < 1 ? 1 : 0) : 0);
  populationCalc();
}

function setKingdomRolls(roll)
{
  kingdomRollSeed = roll ? Math.floor(Math.random() * 2 ** 32) : null;
  extraUniversityRoll = roll ? Math.random() : null;
  populationCalc();
}

function setDensityOverride(enabled)
{
  hasDensityOverride = enabled;
  populationCalc();
}

function kingdomDensity(form, densityRoll, developmentRoll)
{
  if (form.population_density)
  {
    if (hasDensityOverride)
    {
      return nonnegativeNumber(form.population_density.value);
    }

    const density = 5 * densityRoll / squareKilometersPerSquareMile;
    form.population_density.value = roundTo(density, 2);
    return density;
  }

  // Older cached pages still have a density selector.
  if (!form.density_mode)
  {
    return nonnegativeNumber(form.density_km2.value);
  }

  const custom = form.density_mode.value === "custom";
  form.custom_density.disabled = !custom;
  form.development.disabled = custom;

  if (custom)
  {
    return nonnegativeNumber(form.custom_density.value);
  }

  const development = form.development.value === "random" ? developmentRoll : Number(form.development.value);
  return densityRoll * development / squareKilometersPerSquareMile;
}

function kingdomSettlements(population, trade, random)
{
  const largestMultiplier = random ? rollDice(random, 2, 4) + 10 : 15;
  const secondShare = random ? rollDice(random, 2, 4) / 10 : 0.5;
  const townsPerCity = random ? rollDice(random, 2, 8) : 9;
  const cities = [];
  const rankedTowns = [];
  let remaining = population;
  let candidate = Math.sqrt(population) * largestMultiplier;
  // Ross's standard town multiplier needs a city. For smaller realms, use his low-trade method.
  const rankTowns = trade === "low" || Math.round(candidate) < minimumCityPopulation;
  const minimum = rankTowns ? minimumTownPopulation : minimumCityPopulation;

  while (Math.round(candidate) >= minimum && remaining >= minimum)
  {
    const size = Math.min(Math.round(candidate), remaining);
    if (size >= minimumCityPopulation)
    {
      cities.push(size);
    }
    else
    {
      rankedTowns.push(size);
    }
    remaining -= size;
    const reduction = random ? rollDice(random, 2, 4) * 0.05 : 0.25;
    candidate *= cities.length + rankedTowns.length === 1 ? secondShare : 1 - reduction;
  }

  const typicalTownPopulation = 2500;
  const tradeMultiplier = trade === "high" ? 1.5 : 1;
  const townCount = rankTowns
    ? rankedTowns.length
    : Math.min(Math.round(cities.length * townsPerCity * tradeMultiplier), Math.floor(remaining / typicalTownPopulation));
  const townPopulation = rankTowns
    ? rankedTowns.reduce((total, size) => total + size, 0)
    : townCount * typicalTownPopulation;
  const ruralPopulation = rankTowns ? remaining : remaining - townPopulation;
  const isolatedPopulation = ruralPopulation < 20 ? ruralPopulation : Math.round(ruralPopulation * 0.02);
  const possibleVillagePopulation = ruralPopulation - isolatedPopulation;
  const villagePopulation = possibleVillagePopulation >= 20 ? possibleVillagePopulation : 0;

  return {
    cities,
    rankedTowns,
    townCount,
    townPopulation,
    villagePopulation,
    villageCount: villagePopulation ? Math.max(1, Math.round(villagePopulation / 175)) : 0,
    isolatedPopulation: ruralPopulation - villagePopulation,
  };
}

function populationCalc()
{
  const form = document.formDomesday;
  const random = kingdomRollSeed === null ? null : seededRandom(kingdomRollSeed);
  const densityRoll = random ? rollDice(random, 6, 4) : 15;
  const developmentRoll = random ? Math.min(rollDice(random, 1, 8), 5) : 3.75;
  const universityRoll = random ? rollDice(random, 2, 6) : 7;
  const density = kingdomDensity(form, densityRoll, developmentRoll);
  const landArea = nonnegativeNumber(form.kingdomarea_km2.value);
  const estimatedPopulation = Math.round(density * landArea);
  const population = Number.isSafeInteger(estimatedPopulation) ? estimatedPopulation : 0;
  const capacity = nonnegativeNumber(form.agricultural_capacity?.value) || 69.5;
  const requiredLand = population / capacity;
  const cultivatedLand = Math.min(requiredLand, landArea);
  const settlements = kingdomSettlements(population, form.trade_network?.value || "established", random);
  const cities = settlements.cities.filter(size => size < minimumBigCityPopulation);
  const bigCities = settlements.cities.filter(size => size >= minimumBigCityPopulation);
  const cityPopulation = cities.reduce((total, size) => total + size, 0);
  const bigCityPopulation = bigCities.reduce((total, size) => total + size, 0);
  const urbanPopulation = cityPopulation + bigCityPopulation + settlements.townPopulation;
  const spacing = (area, count) => count > 1 ? roundTo(Math.sqrt(area / count), 1) : "N/A";

  form.pop_kingdom.value = formatResult(population);
  form.arable_km2.value = formatResult(roundTo(cultivatedLand, 2));
  form.wilderness_km2.value = formatResult(roundTo(landArea - cultivatedLand, 2));
  form.arable_percent.value = (landArea ? Math.round(100 * (cultivatedLand / landArea)) : 0) + "%";
  form.pop_hermits.value = formatResult(settlements.isolatedPopulation);
  form.pop_villages.value = formatResult(settlements.villagePopulation);
  form.num_villages.value = formatResult(settlements.villageCount);
  form.pop_towns.value = formatResult(settlements.townPopulation);
  form.num_towns.value = formatResult(settlements.townCount);
  form.pop_cities.value = formatResult(cityPopulation);
  form.num_cities.value = formatResult(cities.length);
  form.pop_bigcities.value = formatResult(bigCityPopulation);
  form.num_bigcities.value = formatResult(bigCities.length);
  form.dist_villages.value = formatResult(spacing(cultivatedLand, settlements.villageCount));
  form.dist_towns.value = formatResult(spacing(landArea, settlements.townCount));
  form.dist_cities.value = formatResult(spacing(landArea, settlements.cities.length));

  if (form.density_mode)
  {
    form.density_km2.value = formatResult(roundTo(density, 2));
  }

  if (form.population_density || form.density_mode)
  {
    document.getElementById("land_requirement").hidden = requiredLand <= landArea;
    document.getElementById("kingdom_roll_mode").value = random ? "Using rolled values." : "Using averages.";
    document.getElementById("ranked_cities").value = settlements.cities.map(formatResult).join(" · ") || "None";
    document.getElementById("ranked_towns_row").hidden = !settlements.rankedTowns.length;
    document.getElementById("ranked_towns").value = settlements.rankedTowns.map(formatResult).join(" · ");
    document.getElementById("urban_share").value = population ? roundTo(100 * urbanPopulation / population, 1) + "%" : "0%";
  }

  const areaPerUniversity = 88000 + universityRoll * 1000;
  const universityEstimate = landArea / areaPerUniversity;
  const universities = Math.floor(universityEstimate);
  const extraChance = universityEstimate - universities;
  let universityResult = formatResult(universities);
  if (extraUniversityRoll !== null)
  {
    universityResult = formatResult(universities + (extraUniversityRoll < extraChance ? 1 : 0));
  }
  else if (extraChance > 0)
  {
    const percent = Math.round(extraChance * 100);
    const chance = percent === 0 ? "less than a 1%" : percent === 100 ? "more than a 99%" : "a " + percent + "%";
    universityResult = universities > 0
      ? universityResult + " plus " + chance + " chance of one more"
      : chance + " chance of one";
  }
  form.num_universities.value = universityResult;
  const livestock = Math.floor(population * 2.2);
  const fowl = Math.floor(livestock * 0.68);
  form.num_livestock.value = formatResult(livestock);
  form.num_fowl.value = formatResult(fowl);
  form.num_meat.value = formatResult(livestock - fowl);
  castleCalc();
}

function cityDesc()
{
  city_description = document.formDomesday.cities.options[document.formDomesday.cities.selectedIndex].value;
  document.formDomesday.city_text.value = city_description;
  return true;
}

function businessAutoCalc()
{
  document.formDomesday.pop_business.value=document.formDomesday.pop_city.options[document.formDomesday.pop_city.selectedIndex].value;
  businessCalc();
}

function roundOrPercent(bizPercent)
{
  if (bizPercent < 1)
  {
    bizPercent = Math.round(bizPercent * 100) + "%";
  }
  else
  {
    bizPercent = Math.round(bizPercent);
  }
  return bizPercent;
}

const businessSupport = {
  num_shoemakers: 150,
  num_furriers: 250,
  num_maidservants: 250,
  num_tailors: 250,
  num_barbers: 350,
  num_jewelers: 400,
  num_taverns: 400,
  num_oldclothes: 400,
  num_pastrycooks: 500,
  num_masons: 500,
  num_carpenters: 550,
  num_weavers: 600,
  num_chandlers: 700,
  num_mercers: 700,
  num_coopers: 700,
  num_woodsellers: 2400,
  num_bakers: 800,
  num_watercarriers: 850,
  num_scabbardmakers: 850,
  num_winesellers: 900,
  num_hatmakers: 950,
  num_saddlers: 1000,
  num_chickenbutchers: 1000,
  num_pursemakers: 1100,
  num_butchers: 1200,
  num_fishmongers: 1200,
  num_beersellers: 1400,
  num_bucklemakers: 1400,
  num_plasterers: 1400,
  num_spicemerchants: 1400,
  num_blacksmiths: 1500,
  num_painters: 1500,
  num_roofers: 1800,
  num_locksmiths: 1900,
  num_bathers: 1900,
  num_ropemakers: 1900,
  num_inns: 2000,
  num_tanners: 2000,
  num_copyists: 2000,
  num_sculptors: 2000,
  num_rugmakers: 2000,
  num_harnessmakers: 2000,
  num_bleachers: 2100,
  num_haymerchants: 2300,
  num_cutlers: 2300,
  num_glovemakers: 2400,
  num_woodcarvers: 2400,
  num_apothecaries: 2800,
  num_bookbinders: 3000,
  num_illuminators: 3900,
  num_booksellers: 6300,
};

function setSettlementRolls(roll)
{
  settlementRollSeed = roll ? Math.floor(Math.random() * 2 ** 32) : null;
  businessCalc();
}

function businessCalc()
{
  const form = document.formDomesday;
  const rawPopulation = form.pop_business.value.trim();
  const population = parseNumericInput(rawPopulation);
  const hasPopulation = rawPopulation !== "" && Number.isFinite(population) && population >= 0;
  const random = settlementRollSeed === null ? null : seededRandom(settlementRollSeed);
  const densityRolls = random ? Array.from({length: 7}, () => rollDice(random, 1, 4)).sort((a, b) => a - b) : null;
  const rolledDensity = densityRolls ? 15 * densityRolls.slice(0, 5).reduce((sum, die) => sum + die, 0) : 150;
  const densitySelection = form.urban_density?.value || "150";
  const urbanDensity = densitySelection === "roll" ? rolledDensity : Number(densitySelection);
  const area = hasPopulation ? population / (100 * urbanDensity) : 0;
  const supportsVariation = form.vary_support?.checked;
  const variedSupport = random && supportsVariation;
  // Ross's percentage adjustment simplifies to a support multiplier of 4d4 / 10.
  const supportFactor = () => variedSupport ? rollDice(random, 4, 4) / 10 : 1;
  const estimate = (support) => hasPopulation ? formatResult(roundOrPercent(population / support)) : "—";

  form.citysize_km2.value = formatResult(hasPopulation ? (area < 1 ? Math.ceil(area * 100) / 100 : Math.ceil(area * 10) / 10) : "—");
  form.citysize_acres.value = formatResult(hasPopulation ? Math.ceil(area * 1000000 / 4046.8564224) : "—");
  form.num_thugs.value = estimate(150 / Number(form.thug_zeal.value));
  form.num_clergy.value = estimate(40);
  form.num_nobles.value = estimate(200);
  form.num_lawyers.value = estimate(650);
  form.num_priests.value = estimate(1200);

  for (const [field, support] of Object.entries(businessSupport))
  {
    form[field].value = estimate(support * supportFactor());
  }

  const medicalSupportFactor = supportFactor();
  const magicShopSupport = 2800 * supportFactor();
  form.num_doctors.value = estimate(1700 * medicalSupportFactor);

  if (form.settlement_dwellings)
  {
    const dwellings = Math.round(population / 3);
    form.settlement_dwellings.value = formatResult(hasPopulation ? dwellings : "—");
    form.settlement_buildings.value = hasPopulation && dwellings > 0
      ? formatResult(dwellings) + "–" + formatResult(2 * dwellings)
      : form.settlement_dwellings.value;
    form.num_all_doctors.value = estimate(350 * medicalSupportFactor);
    form.num_magicshops.value = form.include_magic_shops.checked ? estimate(magicShopSupport) : "—";
    form.num_worship.value = estimate(400);
  }

  if (form.urban_density)
  {
    const canRoll = densitySelection === "roll" || supportsVariation;
    form.reroll_settlement.disabled = !canRoll;
    form.reset_settlement.disabled = !random;
    let status = canRoll ? "Click Reroll settlement to apply dice." : "Using the selected defaults.";
    if (random && canRoll)
    {
      status = "Using rolled values.";
      if (densitySelection === "roll")
      {
        status += " Density: " + urbanDensity + " people per hectare.";
      }
    }
    document.getElementById("settlement_roll_mode").value = status;
  }
}

function castleCalc()
{
  const form = document.formDomesday;
  const population = nonnegativeNumber(form.pop_kingdom.value);
  const age = nonnegativeNumber(form.age_kingdom.value);
  const ruins = Math.round((population / 5000000) * Math.sqrt(age));
  const castles = Math.round(population / 50000);
  const fortifications = castles + ruins;
  const settled = Math.round(fortifications * .75);

  form.num_ruins.value = formatResult(ruins);
  form.num_castles.value = formatResult(castles);
  form.num_allcastles.value = formatResult(fortifications);
  form.num_civcastles.value = formatResult(settled);
  form.num_wildcastles.value = formatResult(fortifications - settled);
}

function initialize()
{
  if (window.location.hostname === "rpglibrary.org" || window.location.hostname === "www.rpglibrary.org")
  {
    document.title = "The Domesday Book - RPG Library";
    for (const element of document.querySelectorAll("[data-rpg-library-only]"))
    {
      element.hidden = false;
    }
  }

  kingdomName();
  hexareaCalc();
  businessAutoCalc();
  cityDesc();
}
