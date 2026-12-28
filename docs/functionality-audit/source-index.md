# Interaction source index

Companion to the [36-interface audit](README.md). Static JSX traversal at the audited checkpoint found 730 candidate sites in 66 files. These are **not** 730 rendered widgets: a single site may repeat for many rows, be a form wrapper or render only in a legacy/conditional branch. Custom components can encapsulate other controls. Do not add these counts to the behavior inventory or treat unverified sites as working.

Included: anchors, buttons, forms, inputs, selects, textareas, router links, summaries, Button/IconButton and elements with explicit onClick. D suffix = disabled prop present (possibly conditional); R = readOnly prop present. Numbers are source lines, repeated for multiple sites on a line. Controls without direct click handlers may use form submission, links or native interaction. No confirmed dead action solely from missing onClick.

| Source | Sites | Element and line references |
|---|---:|---|
| [AccessibleDialog.jsx](../../src/AccessibleDialog.jsx) | 1 | button: 21 |
| [AccountMenu.jsx](../../src/AccountMenu.jsx) | 3 | button: 48, 55; NavLink: 54 |
| [AdminAdmission.jsx](../../src/AdminAdmission.jsx) | 3 | button: 25; Link: 26, 35 |
| [AdminDashboard.jsx](../../src/AdminDashboard.jsx) | 5 | summary: 51; Link: 66, 110, 117; button: 106 |
| [AdminReports.jsx](../../src/AdminReports.jsx) | 17 | button: 38, 52, 99; form: 41; select: 41, 44, 45; input: 43, 43, 47; summary: 46; textarea: 48; buttonD: 51, 56, 66, 66, 66 |
| [AdminRequirementManager.jsx](../../src/AdminRequirementManager.jsx) | 14 | select: 41, 45, 46, 83; input: 44; button: 47, 49, 50, 64, 89, 95; buttonD: 65, 65; summary: 75 |
| [AdminSettings.jsx](../../src/AdminSettings.jsx) | 1 | input: 37 |
| [AdminWorkspace.jsx](../../src/AdminWorkspace.jsx) | 13 | NavLink: 25, 26, 37, 41, 44, 44, 44; button: 27, 36, 47; summary: 44; buttonD: 46, 48 |
| [AdmissionNote.jsx](../../src/AdmissionNote.jsx) | 2 | a: 14; summary: 17 |
| [App.jsx](../../src/App.jsx) | 58 | IconButton: 58, 58, 58, 392, 393, 393, 419; button: 58, 58, 58, 232, 233, 276, 280; Button: 79, 79, 237, 250, 273, 273, 283, 288, 380, 381, 387, 419; NavLink: 93, 126, 240, 393; selectD: 255, 299, 301; buttonD: 258, 259, 296; ButtonD: 263, 265, 265, 279, 304, 304, 311, 311, 419; form: 295, 419; inputD: 300; input: 385, 419; select: 386, 419, 419, 419; inputR: 419, 419; textarea: 419; summary: 419 |
| [AppShell.jsx](../../src/AppShell.jsx) | 6 | IconButton: 48, 55, 83, 109; button: 61; a: 135 |
| [AssessmentHistoryResult.jsx](../../src/AssessmentHistoryResult.jsx) | 1 | Link: 55 |
| [AuthScreen.jsx](../../src/AuthScreen.jsx) | 10 | input: 16, 123, 135; button: 19, 125, 129, 136; form: 106; ButtonD: 139; Link: 144 |
| [BookmarkButton.jsx](../../src/BookmarkButton.jsx) | 1 | buttonD: 37 |
| [CareerAssessment.jsx](../../src/CareerAssessment.jsx) | 21 | summary: 66; buttonD: 76, 89, 108, 120, 122, 126, 127, 127, 223; Link: 90, 92, 95, 201, 217, 223, 225; inputD: 115; button: 206; input: 213; select: 214 |
| [CatalogueApproval.jsx](../../src/CatalogueApproval.jsx) | 8 | summary: 8; buttonD: 10, 14, 19, 19; inputD: 11; a: 17; input: 18 |
| [ComparePathwaysPanel.jsx](../../src/ComparePathwaysPanel.jsx) | 7 | button: 133; form: 148; select: 154, 174; buttonD: 187; summary: 274; Link: 301 |
| [CompareRoadmaps.jsx](../../src/CompareRoadmaps.jsx) | 4 | summary: 23, 26, 42; button: 40 |
| [CourseAnchoredJourney.jsx](../../src/CourseAnchoredJourney.jsx) | 5 | summary: 20; a: 24, 26, 29; Link: 30 |
| [CourseDetails.jsx](../../src/CourseDetails.jsx) | 13 | summary: 14, 38, 48, 56, 57; button: 20, 59; a: 37, 42, 54, 55, 56, 57 |
| [CourseDetailsImport.jsx](../../src/CourseDetailsImport.jsx) | 5 | summary: 8; inputD: 11; textareaD: 12; buttonD: 14, 16 |
| [CourseInformationEditor.jsx](../../src/CourseInformationEditor.jsx) | 8 | input: 16, 17; select: 18, 19; textarea: 20; buttonD: 21, 22; button: 23 |
| [CoursePreparationSummary.jsx](../../src/CoursePreparationSummary.jsx) | 4 | summary: 13, 19, 50; button: 47 |
| [CoursePreview.jsx](../../src/CoursePreview.jsx) | 24 | summary: 41, 63, 70, 83, 84, 101, 153; button: 62, 71, 122, 125, 125, 128, 138, 157; a: 65; selectD: 74; Link: 124, 141, 147, 154; select: 130, 132; input: 142 |
| [CoursePreviewEntry.jsx](../../src/CoursePreviewEntry.jsx) | 1 | Link: 23 |
| [CourseRoadmapActions.jsx](../../src/CourseRoadmapActions.jsx) | 3 | buttonD: 20, 22; Link: 23 |
| [CoveragePanel.jsx](../../src/CoveragePanel.jsx) | 16 | summary: 40, 63, 78, 111; button: 65, 120; select: 70, 114; input: 74, 118; a: 80, 85; buttonD: 93, 94; form: 112; textarea: 119 |
| [DialogOffering.jsx](../../src/DialogOffering.jsx) | 4 | summary: 13; button: 28, 169; a: 101 |
| [EducationRoadmap.jsx](../../src/EducationRoadmap.jsx) | 37 | button: 44, 122, 122, 124, 133, 135, 135, 180; summary: 53, 62, 63, 67, 70, 118, 120; a: 53, 55, 68, 70, 129; Link: 116, 120, 120, 123, 127, 238, 250, 255, 259, 260; selectD: 131; buttonD: 134, 136, 138, 138; form: 138; select: 138 |
| [EntryRequirements.jsx](../../src/EntryRequirements.jsx) | 29 | summary: 43, 50, 74, 88, 91; a: 44; button: 68, 68, 89, 91, 94, 96; input: 71, 75, 82, 83, 84, 85; select: 72; textarea: 76, 87, 88; buttonD: 77, 78, 89, 96, 97, 97; selectD: 81 |
| [Explorer.jsx](../../src/Explorer.jsx) | 1 | button: 33 |
| [HistoricalEducationRoadmap.jsx](../../src/HistoricalEducationRoadmap.jsx) | 23 | button: 79, 80, 87, 87, 87, 93, 94, 101, 125, 126; Link: 81, 102, 110, 116, 119, 120, 124; buttonD: 123; summary: 137, 155, 156; a: 150, 155 |
| [Interface.jsx](../../src/Interface.jsx) | 3 | button: 8, 16, 20 |
| [JourneyStage.jsx](../../src/JourneyStage.jsx) | 1 | summary: 6 |
| [ManagePackages.jsx](../../src/ManagePackages.jsx) | 17 | select: 51, 158; input: 74, 147, 154; button: 76, 81, 82, 90, 153, 155; form: 140; buttonD: 141, 162, 163; inputR: 148; textarea: 151 |
| [ManagePathways.jsx](../../src/ManagePathways.jsx) | 15 | select: 49, 145; input: 71, 140, 142; button: 73, 78, 79, 90; form: 133; buttonD: 134, 154, 155; inputR: 141; textarea: 144 |
| [ManageProgrammes.jsx](../../src/ManageProgrammes.jsx) | 32 | select: 72, 86, 113, 204, 205, 208; input: 92, 162; buttonD: 96, 217, 218, 242, 246, 248; button: 100, 101, 109, 167, 169, 170, 178, 220, 221, 224; a: 164; selectD: 175; form: 200; inputR: 203; textarea: 209; Link: 213, 222, 247 |
| [ManageStudents.jsx](../../src/ManageStudents.jsx) | 17 | select: 44, 130; input: 58, 123, 124, 127, 129, 131; button: 61, 66, 67, 75; form: 115; buttonD: 116, 136, 137; summary: 128 |
| [ManageUniversities.jsx](../../src/ManageUniversities.jsx) | 12 | select: 60, 61, 80; input: 63; buttonD: 64, 98, 100, 100; button: 67, 68, 76; a: 74 |
| [MyFavorites.jsx](../../src/MyFavorites.jsx) | 8 | Link: 32, 85; buttonD: 33; button: 75, 81, 85; input: 76; select: 77 |
| [NotificationBell.jsx](../../src/NotificationBell.jsx) | 9 | button: 29, 34, 114, 125; buttonD: 122, 132, 136, 137; Link: 141 |
| [ProgrammeCatalogue.jsx](../../src/ProgrammeCatalogue.jsx) | 31 | a: 38, 39, 47; summary: 41, 85, 91, 96, 99; NavLink: 73; button: 73, 73, 74, 74, 76, 79, 99, 99, 99, 99, 102; select: 81, 83; input: 82, 87; textarea: 88, 102; buttonD: 89, 92, 100, 100, 102 |
| [ProgrammeRequirementsViewer.jsx](../../src/ProgrammeRequirementsViewer.jsx) | 7 | summary: 19, 37, 54, 76; a: 43, 71; button: 73 |
| [RecommendationHistory.jsx](../../src/RecommendationHistory.jsx) | 8 | Link: 83, 133, 152; buttonD: 84; button: 129, 146; input: 138; select: 139 |
| [ReferenceProgrammeEditor.jsx](../../src/ReferenceProgrammeEditor.jsx) | 7 | form: 16; selectD: 17; input: 18, 20; select: 19; buttonD: 20; button: 21 |
| [Reminders.jsx](../../src/Reminders.jsx) | 43 | form: 57; select: 59, 64, 115, 121, 238, 241, 245; input: 68, 71, 72, 75, 88; textarea: 69; buttonD: 78, 79, 91, 157, 162, 196, 216, 217, 267, 268; button: 113, 159, 170, 195, 201, 346; summary: 134; Link: 140, 259, 342, 343, 344; IconButton: 142, 143, 145, 146, 149, 218, 260 |
| [ReportPreviewModal.jsx](../../src/ReportPreviewModal.jsx) | 4 | button: 24, 25; buttonD: 25, 25 |
| [RequirementBulkImport.jsx](../../src/RequirementBulkImport.jsx) | 5 | summary: 7; inputD: 8; textareaD: 9; buttonD: 10, 11 |
| [RequirementForm.jsx](../../src/RequirementForm.jsx) | 20 | form: 23; selectD: 28, 29, 30, 31, 32; select: 40; input: 40, 40, 40, 42, 42, 46; textarea: 43, 44, 46; button: 44, 45; buttonD: 48, 48 |
| [RequirementRuleEditor.jsx](../../src/RequirementRuleEditor.jsx) | 11 | button: 14, 36; input: 16; select: 17, 20, 22, 27, 32; buttonD: 22; textarea: 30, 34 |
| [RequirementText.jsx](../../src/RequirementText.jsx) | 1 | summary: 23 |
| [RoadmapChrome.jsx](../../src/RoadmapChrome.jsx) | 10 | button: 63, 77, 89, 164, 167, 288; form: 126; input: 150; buttonD: 269; Link: 285 |
| [SchoolPreparation.jsx](../../src/SchoolPreparation.jsx) | 1 | summary: 24 |
| [SpmPreparation.jsx](../../src/SpmPreparation.jsx) | 7 | selectD: 11; button: 20, 29, 34, 54; summary: 31, 55 |
| [StudentDashboard.jsx](../../src/StudentDashboard.jsx) | 13 | Link: 34, 39, 88, 102, 105, 139, 169, 223, 228, 229, 230; button: 128, 213 |
| [StudentNavigation.jsx](../../src/StudentNavigation.jsx) | 2 | NavLink: 24; button: 39 |
| [StudentProfile.jsx](../../src/StudentProfile.jsx) | 11 | button: 37; input: 44; buttonD: 45, 48, 49, 64, 65; form: 61; selectD: 72; inputR: 76; textareaD: 81 |
| [StudentProgrammeCard.jsx](../../src/StudentProgrammeCard.jsx) | 1 | button: 26 |
| [StudentProgrammeView.jsx](../../src/StudentProgrammeView.jsx) | 2 | button: 26, 28 |
| [StudentSettings.jsx](../../src/StudentSettings.jsx) | 7 | form: 38; inputR: 48; button: 49, 85, 115; buttonD: 55, 92 |
| [UnifiedRoadmap.jsx](../../src/UnifiedRoadmap.jsx) | 32 | button: 73, 75, 157, 194, 214, 243, 265, 290, 306, 340, 352, 390, 440, 492, 755, 780; select: 100, 768; a: 431; buttonD: 486, 710, 785; Link: 501, 502, 555, 814, 815, 834; summary: 601, 610; input: 603, 800 |
| [UniversityCourses.jsx](../../src/UniversityCourses.jsx) | 8 | select: 16; input: 24; summary: 29, 56; button: 32, 45; buttonD: 51, 53 |
| [UniversityExplorer.jsx](../../src/UniversityExplorer.jsx) | 9 | button: 91, 101, 117, 118; input: 97; buttonD: 114; a: 124, 128; summary: 125 |
| [UniversityForm.jsx](../../src/UniversityForm.jsx) | 20 | select: 36, 36; textarea: 36; input: 36; buttonD: 39, 66, 67, 83, 85, 90, 91; button: 41, 42, 92; form: 45; summary: 59; inputD: 67; a: 72; textareaD: 82; NavLink: 87 |
| [UniversityMedia.jsx](../../src/UniversityMedia.jsx) | 2 | a: 21, 31 |
| [UniversityProgramme.jsx](../../src/UniversityProgramme.jsx) | 6 | a: 11, 29; button: 38, 63; summary: 76, 84 |
