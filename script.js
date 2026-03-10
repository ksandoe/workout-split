const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const DEFAULT_PLAN = [
  { day: "Monday", muscles: "Chest, Triceps", exercises: "Bench press, Incline dumbbell press" },
  { day: "Tuesday", muscles: "Back, Biceps", exercises: "Pull-ups, Rows" },
  { day: "Wednesday", muscles: "Legs", exercises: "Squats, Romanian deadlifts" },
  { day: "Thursday", muscles: "Shoulders, Core", exercises: "Overhead press, Lateral raises" },
  { day: "Friday", muscles: "Glutes, Hamstrings", exercises: "Hip thrusts, Leg curls" },
  { day: "Saturday", muscles: "", exercises: "" },
  { day: "Sunday", muscles: "", exercises: "" },
];

const plannerGrid = document.getElementById("planner-grid");
const dayCardTemplate = document.getElementById("day-card-template");
const summaryMetrics = document.getElementById("summary-metrics");
const warningBanner = document.getElementById("warning-banner");
const resetButton = document.getElementById("reset-button");
const themeToggle = document.getElementById("theme-toggle");
const themeToggleLabel = document.querySelector(".theme-toggle-label");
const templateSelect = document.getElementById("template-select");
const applyTemplateButton = document.getElementById("apply-template");

const storageKey = "weekly-workout-planner";
const themeStorageKey = "weekly-workout-theme";

let plannerState = loadPlanner();
const plannerCards = [];
let draggedIndex = null;

const TEMPLATES = {
  custom: DEFAULT_PLAN,
  "push-pull-legs": [
    { day: "Monday", muscles: "Chest, Shoulders, Triceps", exercises: "Bench press, Incline press, Tricep pushdowns" },
    { day: "Tuesday", muscles: "Back, Biceps", exercises: "Pull-ups, Barbell rows, Hammer curls" },
    { day: "Wednesday", muscles: "Legs, Core", exercises: "Back squats, Lunges, Hanging leg raises" },
    { day: "Thursday", muscles: "Chest, Shoulders, Triceps", exercises: "Overhead press, Dips, Lateral raises" },
    { day: "Friday", muscles: "Back, Biceps", exercises: "Lat pulldowns, Seated rows, EZ-bar curls" },
    { day: "Saturday", muscles: "Legs, Glutes", exercises: "Romanian deadlifts, Leg press, Calf raises" },
    { day: "Sunday", muscles: "", exercises: "" },
  ],
  "upper-lower": [
    { day: "Monday", muscles: "Chest, Back, Shoulders", exercises: "Bench press, Rows, Overhead press" },
    { day: "Tuesday", muscles: "Legs, Glutes, Core", exercises: "Squats, Hip thrusts, Planks" },
    { day: "Wednesday", muscles: "", exercises: "" },
    { day: "Thursday", muscles: "Chest, Back, Arms", exercises: "Incline press, Pull-ups, Skull crushers" },
    { day: "Friday", muscles: "Legs, Hamstrings, Calves", exercises: "Deadlifts, Split squats, Calf raises" },
    { day: "Saturday", muscles: "", exercises: "" },
    { day: "Sunday", muscles: "", exercises: "" },
  ],
  "bro-split": [
    { day: "Monday", muscles: "Chest", exercises: "Bench press, Incline dumbbell press, Cable flyes" },
    { day: "Tuesday", muscles: "Back", exercises: "Pull-ups, Rows, Straight-arm pulldowns" },
    { day: "Wednesday", muscles: "Shoulders", exercises: "Overhead press, Lateral raises, Rear delt flyes" },
    { day: "Thursday", muscles: "Legs", exercises: "Squats, Leg press, Romanian deadlifts" },
    { day: "Friday", muscles: "Arms, Core", exercises: "Barbell curls, Skull crushers, Cable crunches" },
    { day: "Saturday", muscles: "", exercises: "" },
    { day: "Sunday", muscles: "", exercises: "" },
  ],
};

function loadPlanner() {
  const saved = window.localStorage.getItem(storageKey);

  if (!saved) {
    return structuredClone(DEFAULT_PLAN);
  }

  try {
    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed) || parsed.length !== DAYS.length) {
      return structuredClone(DEFAULT_PLAN);
    }

    return parsed.map((entry, index) => ({
      day: DAYS[index],
      muscles: typeof entry.muscles === "string" ? entry.muscles : "",
      exercises: typeof entry.exercises === "string" ? entry.exercises : "",
    }));
  } catch {
    return structuredClone(DEFAULT_PLAN);
  }
}

function savePlanner() {
  window.localStorage.setItem(storageKey, JSON.stringify(plannerState));
}

function loadTheme() {
  const savedTheme = window.localStorage.getItem(themeStorageKey);

  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }

  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function saveTheme(theme) {
  window.localStorage.setItem(themeStorageKey, theme);
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  themeToggleLabel.textContent = theme === "dark" ? "Dark mode" : "Light mode";
}

function cloneTemplate(templateKey) {
  const template = TEMPLATES[templateKey] ?? DEFAULT_PLAN;
  return template.map((entry, index) => ({
    day: DAYS[index],
    muscles: entry.muscles,
    exercises: entry.exercises,
  }));
}

function movePlannerItem(fromIndex, toIndex) {
  if (fromIndex === toIndex || fromIndex === null || toIndex === null) {
    return;
  }

  const [moved] = plannerState.splice(fromIndex, 1);
  plannerState.splice(toIndex, 0, moved);
  savePlanner();
  renderPlanner();
}

function clearDragState() {
  plannerCards.forEach(({ dayCard }) => dayCard.classList.remove("drag-target", "is-dragging"));
  draggedIndex = null;
}

function normalizeMuscles(value) {
  return value
    .split(",")
    .map((muscle) => muscle.trim().toLowerCase())
    .filter(Boolean);
}

function buildWarnings() {
  const warnings = [];

  for (let index = 1; index < plannerState.length; index += 1) {
    const previousMuscles = normalizeMuscles(plannerState[index - 1].muscles);
    const currentMuscles = normalizeMuscles(plannerState[index].muscles);
    const overlap = currentMuscles.filter((muscle) => previousMuscles.includes(muscle));

    if (overlap.length > 0) {
      warnings.push({
        day: plannerState[index].day,
        previousDay: plannerState[index - 1].day,
        overlap,
      });
    }
  }

  return warnings;
}

function buildSummary(warnings) {
  const activeDays = plannerState.filter((entry) => entry.muscles.trim() || entry.exercises.trim()).length;
  const plannedMuscles = new Set(plannerState.flatMap((entry) => normalizeMuscles(entry.muscles)));
  const uniqueExercises = new Set(
    plannerState
      .flatMap((entry) => entry.exercises.split(","))
      .map((exercise) => exercise.trim())
      .filter(Boolean),
  );

  const metrics = [
    {
      value: `${activeDays}/7`,
      label: "Planned days",
      copy: activeDays === 0 ? "No training assigned yet." : "Days with a muscle group or exercise scheduled.",
    },
    {
      value: `${plannedMuscles.size}`,
      label: "Muscle groups",
      copy: plannedMuscles.size === 0 ? "Add a split to start balancing recovery." : "Unique muscle groups across the week.",
    },
    {
      value: `${uniqueExercises.size}`,
      label: "Exercises",
      copy: uniqueExercises.size === 0 ? "Exercises are optional but helpful for detail." : "Exercise slots currently planned.",
    },
    {
      value: `${warnings.length}`,
      label: "Recovery warnings",
      copy: warnings.length === 0 ? "No back-to-back muscle group conflicts detected." : "Consecutive-day overlaps to review.",
    },
  ];

  summaryMetrics.innerHTML = metrics
    .map(
      (metric) => `
        <div class="metric-card">
          <p class="metric-value">${metric.value}</p>
          <p class="metric-label">${metric.label}</p>
          <p class="metric-copy">${metric.copy}</p>
        </div>
      `,
    )
    .join("");
}

function renderWarnings(warnings) {
  if (warnings.length === 0) {
    warningBanner.classList.add("hidden");
    warningBanner.textContent = "";
    return;
  }

  const message = warnings
    .map((warning) => {
      const formattedMuscles = warning.overlap.map(capitalize).join(", ");
      return `${warning.day} repeats ${formattedMuscles} from ${warning.previousDay}.`;
    })
    .join(" ");

  warningBanner.textContent = message;
  warningBanner.classList.remove("hidden");
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function refreshPlannerUi() {
  const warnings = buildWarnings();
  const warningDayMap = new Map(warnings.map((warning) => [warning.day, warning]));

  plannerCards.forEach(({ dayCard, dayStatus, warningPill, dayName }, index) => {
    const entry = plannerState[index];
    const warning = warningDayMap.get(entry.day);

    dayName.textContent = entry.day;
    dayStatus.textContent = entry.muscles.trim() || entry.exercises.trim() ? "Workout planned" : "Recovery / rest day";
    dayCard.classList.toggle("has-warning", Boolean(warning));

    if (warning) {
      warningPill.classList.remove("hidden");
      warningPill.textContent = `Repeats ${warning.overlap.map(capitalize).join(", ")}`;
      return;
    }

    warningPill.classList.add("hidden");
    warningPill.textContent = "Consecutive warning";
  });

  buildSummary(warnings);
  renderWarnings(warnings);
}

function renderPlanner() {
  plannerCards.length = 0;

  plannerGrid.innerHTML = "";

  plannerState.forEach((entry, index) => {
    const dayCard = dayCardTemplate.content.firstElementChild.cloneNode(true);
    const dayName = dayCard.querySelector(".day-name");
    const dayStatus = dayCard.querySelector(".day-status");
    const muscleInput = dayCard.querySelector(".muscle-input");
    const exerciseInput = dayCard.querySelector(".exercise-input");
    const warningPill = dayCard.querySelector(".warning-pill");
    const dragHandle = dayCard.querySelector(".drag-handle");

    dayName.textContent = entry.day;
    muscleInput.value = entry.muscles;
    exerciseInput.value = entry.exercises;
    dayCard.draggable = true;

    muscleInput.addEventListener("input", (event) => {
      plannerState[index].muscles = event.target.value;
      savePlanner();
      refreshPlannerUi();
    });

    exerciseInput.addEventListener("input", (event) => {
      plannerState[index].exercises = event.target.value;
      savePlanner();
      refreshPlannerUi();
    });

    dragHandle.addEventListener("mousedown", () => {
      dragHandle.style.cursor = "grabbing";
    });

    dragHandle.addEventListener("mouseup", () => {
      dragHandle.style.cursor = "grab";
    });

    dayCard.addEventListener("dragstart", (event) => {
      if (event.target !== dayCard && event.target !== dragHandle) {
        event.preventDefault();
        return;
      }

      draggedIndex = index;
      dayCard.classList.add("is-dragging");
      event.dataTransfer.effectAllowed = "move";
    });

    dayCard.addEventListener("dragover", (event) => {
      event.preventDefault();

      if (draggedIndex === null || draggedIndex === index) {
        return;
      }

      plannerCards.forEach(({ dayCard: card }) => card.classList.remove("drag-target"));
      dayCard.classList.add("drag-target");
    });

    dayCard.addEventListener("drop", (event) => {
      event.preventDefault();
      const sourceIndex = draggedIndex;
      const dropIndex = index;
      clearDragState();
      movePlannerItem(sourceIndex, dropIndex);
    });

    dayCard.addEventListener("dragend", () => {
      clearDragState();
      dragHandle.style.cursor = "grab";
    });

    plannerCards.push({ dayCard, dayName, dayStatus, warningPill, muscleInput, exerciseInput });
    plannerGrid.appendChild(dayCard);
  });

  refreshPlannerUi();
}

resetButton.addEventListener("click", () => {
  plannerState = structuredClone(DEFAULT_PLAN);
  savePlanner();
  renderPlanner();
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  saveTheme(nextTheme);
});

applyTemplateButton.addEventListener("click", () => {
  plannerState = cloneTemplate(templateSelect.value);
  savePlanner();
  renderPlanner();
});

applyTheme(loadTheme());

renderPlanner();
