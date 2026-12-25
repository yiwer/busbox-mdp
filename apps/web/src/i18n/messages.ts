import type { AppLocale } from './locale';

export interface ConsoleMessages {
  brandName: string;
  brandSubtitle: string;
  nav: {
    groupWorkbench: string;
    overview: string;
    groupOperations: string;
    groupPlanning: string;
    groupNetwork: string;
    masterData: string;
    stops: string;
    lines: string;
    signs: string;
    productionQueue: string;
    batches: string;
    deliveries: string;
    workspaces: string;
    shelves: string;
    groupDesign: string;
    templates: string;
    schemas: string;
    resources: string;
    tokens: string;
    groupGovernance: string;
    settings: string;
    auditLogs: string;
    agentGovernance: string;
    assistant: string;
    assistantDrawer: string;
    assistantShortcut: string;
    expandNav: string;
    liveTrack: string;
    workspaceTrackPrefix: string;
    workspaceBannerPrefix: string;
    switchToLive: string;
    languageLabel: string;
    themeLight: string;
    themeDark: string;
    refreshSession: string;
    signOut: string;
    tenantLabel: string;
    sessionVer: string;
  };
  auth: {
    loading: string;
    signInTitle: string;
    signInDescription: string;
    signInAction: string;
    retryAction: string;
    sessionRefreshed: string;
    signedOutTitle: string;
    signedOutDescription: string;
  };
  common: {
    searchPlaceholder: string;
    moreFilters: string;
    filterTitle: string;
    reset: string;
    done: string;
    clearAll: string;
    create: string;
    edit: string;
    save: string;
    cancel: string;
    delete: string;
    confirmDelete: string;
    enable: string;
    disable: string;
    restore: string;
    enabled: string;
    disabled: string;
    all: string;
    status: string;
    actions: string;
    loading: string;
    emptyTitle: string;
    emptyDescription: string;
    systemPreset: string;
    noPermission: string;
    totalItems: (count: number) => string;
  };
  masterData: {
    title: string;
    subtitle: string;
    navLabel: string;
    backToMenu: string;
    sections: {
      regions: { label: string; description: string };
      landmarks: { label: string; description: string };
      metro: { label: string; description: string };
      'code-tables': { label: string; description: string };
      'custom-fields': { label: string; description: string };
      companies: { label: string; description: string };
    };
  };
  m3: {
    templates: {
      title: string;
      subtitle: string;
      openTokens: string;
      openSchemas: string;
      openResources: string;
      readyNotice: string;
      newTemplate: string;
      kindAll: string;
      viewCards: string;
      viewTable: string;
      widthFilterPlaceholder: string;
      heightFilterPlaceholder: string;
      archivedActive: string;
      archivedOnly: string;
      archivedAll: string;
      openStudio: string;
      cloneAction: string;
      archiveAction: string;
      restoreAction: string;
      publishAction: string;
      deleteAction: string;
      impactAction: string;
      unpublishedDraftBadge: string;
      pendingAdaptationBadge: string;
      archivedBadge: string;
      versionPill: (v: number) => string;
      m2RefsPill: (count: number) => string;
      colTemplate: string;
      colKind: string;
      colDimensions: string;
      colStatus: string;
      colRefs: string;
      createDialogTitle: string;
      nameLabel: string;
      descriptionLabel: string;
      kindLabel: string;
      schemaLabel: string;
      widthMmLabel: string;
      heightMmLabel: string;
      bleedMmLabel: string;
      defaultDpiLabel: string;
      cropMarksLabel: string;
      confirmCreate: string;
      createSuccess: string;
      cloneSuccess: string;
      archiveSuccess: string;
      restoreSuccess: string;
      publishSuccess: (v: number) => string;
      deleteDialogTitle: string;
      deleteConfirmBody: string;
      deleteInUseGuidance: string;
      softArchiveInstead: string;
      deleteSuccess: string;
      impactDialogTitle: string;
      impactSummary: (candidate: number, impacted: number, zeroDiff: number) => string;
    };
    studio: {
      backToTemplates: string;
      returnToSchemas: string;
      modeDesign: string;
      modeWireframe: string;
      dataSourceLabel: string;
      themeLabel: string;
      undo: string;
      redo: string;
      exportProof: string;
      exportSvg: string;
      exportPng: string;
      exportJpeg: string;
      exportPdf: string;
      saveDraft: string;
      publishVersion: string;
      unpublishedChanges: string;
      savedStatus: string;
      pendingAdaptationBadge: string;
      revConflictTitle: string;
      revConflictBody: string;
      reloadLatest: string;
      tabLayers: string;
      tabDataFields: string;
      filterLayersPlaceholder: string;
      filterFieldsPlaceholder: string;
      dragFieldHint: string;
      insertToCanvas: string;
      actionShow: string;
      actionHide: string;
      actionWrap: string;
      actionDuplicate: string;
      actionDelete: string;
      toolSelect: string;
      toolPan: string;
      toolText: string;
      toolContainer: string;
      toolOverlay: string;
      toolFit: string;
      overlayDragHint: string;
      drawerSandbox: string;
      drawerDiagnostics: string;
      drawerPatch: string;
      drawerDsl: string;
      sandboxApply: string;
      sandboxInvalidJson: string;
      noDiagnostics: string;
      noPendingPatch: string;
      inspectorHeading: string;
      inspectorNodeKind: string;
      inspectorNodeId: string;
      inspectorNodeName: string;
      inspectorPositionMode: string;
      inspectorOverlayCoords: string;
      inspectorTextPreview: string;
      inspectorExtensionHint: string;
      locatedFieldBanner: (fieldPath: string) => string;
      exportReadyTitle: (format: string) => string;
      saveSuccessTitle: string;
      publishSuccessTitle: (v: number) => string;
      wasmRenderLabel: (ms: number) => string;
      boardHashLabel: string;
      derivedSectionTitle: string;
      addDerivedButton: string;
      // Ticket 09 deep authoring keys
      toolLoop: string;
      toolImage: string;
      toolSubtemplate: string;
      toolSwitchTemplate: string;
      toolQrcode: string;
      toolBarcode: string;
      toolToggleBleed: string;
      toolToggleSelectionBox: string;
      stateDefaultPill: string;
      stateAddPill: string;
      stateConditionLabel: string;
      stateOverridesHeading: string;
      stateRemoveButton: string;
      artboardPresetHeading: string;
      artboardSizeHeading: string;
      artboardWidthLabel: string;
      artboardHeightLabel: string;
      containerModeHeading: string;
      containerModeRow: string;
      containerModeColumn: string;
      containerModeGrid: string;
      containerModeOverlay: string;
      alignMatrixHeading: string;
      overlaySnapHeading: string;
      snapTopLeft: string;
      snapTopRight: string;
      snapBottomLeft: string;
      snapBottomRight: string;
      collapseEmptyTracksLabel: string;
      simulateEmptyTrackBtn: string;
      simulateEmptyTrackActive: string;
      typographyHeading: string;
      orientationHeading: string;
      orientHorizontal: string;
      orientVertical: string;
      verticalLatinHeading: string;
      latinUpright: string;
      latinRotateRun: string;
      inkFitLabel: string;
      shrinkGroupLabel: string;
      shrinkGroupNone: string;
      shrinkGroupLinkedBadge: (count: number, scale?: number) => string;
      spansHeading: string;
      addTextSpanBtn: string;
      addFieldPillBtn: string;
      addDerivedPillBtn: string;
      addCustomCelPillBtn: string;
      spanWeightLabel: string;
      spanRemoveBtn: string;
      swatchFillHeading: string;
      swatchTextColorHeading: string;
      swatchNoTokens: string;
      visibilityRuleHeading: string;
      loopSettingsHeading: string;
      loopListExprLabel: string;
      loopItemVarLabel: string;
      loopFilterHeading: string;
      loopSliceStartLabel: string;
      loopSliceEndLabel: string;
      subtemplateHeading: string;
      subtemplateTargetLabel: string;
      subtemplateDataLabel: string;
      subtemplateArgsHeading: string;
      subtemplateAddArgBtn: string;
      switchTemplateHeading: string;
      switchAddBranchBtn: string;
      switchDefaultTargetLabel: string;
      codePayloadLabel: string;
      qrEccLabel: string;
      barcodeSymbologyLabel: string;
      ruleVisualMode: string;
      ruleCelMode: string;
      ruleCombinatorAnd: string;
      ruleCombinatorOr: string;
      ruleAddClauseBtn: string;
      ruleFieldLabel: string;
      ruleOperatorLabel: string;
      ruleRightModeLiteral: string;
      ruleRightModeField: string;
      ruleValueLabel: string;
      ruleLockedBanner: string;
      ruleRunTrialBtn: string;
      ruleHitMatch: string;
      ruleHitNoMatch: string;
      derivedModalTitleCreate: string;
      derivedModalTitleEdit: string;
      derivedPaneScope: string;
      derivedPaneFormula: string;
      derivedPaneTrial: string;
      derivedVarNameLabel: string;
      derivedDescLabel: string;
      derivedScopeLabel: string;
      derivedScopeUnit: string;
      derivedScopePlacement: string;
      derivedScopeVisit: string;
      derivedScopeItem: string;
      derivedFormulaModeVisual: string;
      derivedFormulaModeCel: string;
      derivedQuickTemplateLabel: string;
      derivedCursorRouteLabel: string;
      derivedCursorStopLabel: string;
      derivedRunTrialBtn: string;
      derivedInferredTypeLabel: string;
      derivedInputPathsLabel: string;
      derivedOutputLabel: string;
      derivedReferencesHeading: (count: number) => string;
      derivedDeleteBlockedMsg: string;
      derivedDeleteBtn: string;
      derivedSaveBtn: string;
      derivedRenameNotice: (oldName: string, newName: string, count: number) => string;
      adaptCheckAndUseBtn: string;
      adaptBannerTitle: string;
      adaptBannerDescription: string;
      adaptLocateBtn: string;
      adaptAppliedStillPaused: (count: number) => string;
      adaptRenameFromLabel: string;
      adaptRenameToLabel: string;
      // Phase 3.5 Studio v2.2 Dual-Mode Print Color Picker & Universal {/} Property Binding
      colorModeLabel: string;
      colorModeDtcg: string;
      colorModeHex: string;
      hexInputLabel: string;
      hexInputPlaceholder: string;
      hexNativePickerLabel: string;
      hexApplyBtn: string;
      hexInvalidError: string;
      hexPrintSafetyHint: string;
      colorActiveHexBadge: string;
      propBindTriggerLabel: (label: string) => string;
      propBindDialogTitle: (label: string) => string;
      propBindExpectedType: string;
      propBindExprLabel: string;
      propBindExprPlaceholder: string;
      propBindTabSystem: string;
      propBindTabDerived: string;
      propBindTabCel: string;
      propBindSearchPlaceholder: string;
      propBindShowAllTypes: string;
      propBindLivePreview: string;
      propBindApply: string;
      propBindUnbind: string;
      propBindUnboundHint: string;
      propBindEmptyCandidates: string;
      propBindCreateDerived: string;
      propBindPresetsHeading: string;
      propBindBoundStripHeading: string;
      // Phase 4 Ticket 08: Studio AI bb-agent streaming & governance
      agentModeBadge: string;
      localModeBadge: string;
      agentToolsetHint: string;
      agentAccessMissingPermTitle: string;
      agentAccessMissingPermDesc: string;
      agentAccessMissingEntTitle: string;
      agentAccessMissingEntDesc: string;
      agentStreamingStatus: string;
      agentStopRunBtn: string;
      agentToolTraceHeading: (count: number) => string;
      agentHighlightedNodesLabel: string;
      agentAuditSendToAgentBtn: string;
      agentAuditSendToLocalBtn: string;
      agentErrorCreditsExhaustedTitle: string;
      agentErrorConcurrencyTitle: string;
      agentErrorStepLimitTitle: string;
      agentErrorGenericTitle: (code: string) => string;
      agentApprovalRequiredSummary: string;
      agentPatchAppliedSummary: (count: number) => string;
      agentNoPatchCompletedSummary: string;
      agentStepUpTitle: string;
      agentStepUpDesc: string;
      agentStepUpOpenBtn: string;
      agentStepUpRecheckBtn: string;
      agentStepUpDismissBtn: string;
    };
    schemas: {
      title: string;
      subtitle: string;
      createCustom: string;
      fieldChangePreview: string;
      kindAll: string;
      kindBuiltin: string;
      kindCustom: string;
      tabFields: string;
      tabDrift: string;
      tabJson: string;
      versionLabel: string;
      builtinBadge: string;
      customBadge: string;
      reservedBadge: string;
      colPath: string;
      colDisplayName: string;
      colType: string;
      colFlags: string;
      requiredFlag: string;
      customFlag: string;
      driftTitle: string;
      driftNone: string;
      driftDetected: string;
      safeChangesHeading: string;
      breakingChangesHeading: string;
      syncPublishBtn: string;
      syncSuccessTitle: string;
      createDialogTitle: string;
      slugLabel: string;
      nameLabel: string;
      descriptionLabel: string;
      templateKindLabel: string;
      fieldsLabel: string;
      addFieldRow: string;
      confirmCreate: string;
      createSuccessTitle: string;
      proposalDialogTitle: string;
      proposalRestoredNotice: string;
      targetPathLabel: string;
      actionLabel: string;
      actionRename: string;
      actionChangeType: string;
      actionRemove: string;
      actionDisable: string;
      actionTighten: string;
      nextPathLabel: string;
      nextTypeLabel: string;
      nextRequiredLabel: string;
      nextEnumCodesLabel: string;
      previewImpactBtn: string;
      applyChangeBtn: string;
      discardProposalBtn: string;
      affectedTemplatesTitle: string;
      affectedParentsTitle: string;
      affectedRecordsTitle: string;
      liveDistinctLabel: string;
      workspaceDistinctLabel: string;
      frozenSnapshotsLabel: string;
      locateReferenceBtn: string;
      noAffectedTemplates: string;
      applySuccessTitle: string;
      suspendedCountSummary: (tplCount: number, parentCount: number) => string;
    };
    tokens: {
      title: string;
      subtitle: string;
      viewWorkbench: string;
      viewMatrix: string;
      viewJson: string;
      activeThemeLabel: string;
      activeProductionBadge: string;
      saveChanges: string;
      exportDtcg: string;
      activateTheme: string;
      addColorToken: string;
      addTypographyToken: string;
      addThemeVariant: string;
      colorPaletteHeading: string;
      typographyHeading: string;
      matrixHeading: string;
      colTokenPath: string;
      colSrgb: string;
      colCmyk: string;
      colSpot: string;
      colFontFamily: string;
      colSizeMm: string;
      colWeight: string;
      colLineHeight: string;
      baseThemeCol: string;
      overrideAction: string;
      inheritLabel: string;
      editColorDialogTitle: string;
      tokenPathLabel: string;
      srgbLabel: string;
      cmykCLabel: string;
      cmykMLabel: string;
      cmykYLabel: string;
      cmykKLabel: string;
      spotColorLabel: string;
      descriptionLabel: string;
      editTypoDialogTitle: string;
      addThemeDialogTitle: string;
      themeKeyLabel: string;
      activateDialogTitle: string;
      activateDialogWarning: string;
      targetThemeLabel: string;
      confirmActivate: string;
      saveSuccessTitle: string;
      activateSuccessTitle: string;
      previousHashLabel: string;
      nextHashLabel: string;
      changedTokensLabel: string;
      exportReadyNotice: string;
    };
    resources: {
      title: string;
      subtitle: string;
      tabImages: string;
      tabFonts: string;
      tabPinIcons: string;
      uploadAsset: string;
      batchUploadPins: string;
      filterByTags: string;
      allGroups: string;
      colName: string;
      colMeta: string;
      colHash: string;
      colTagsOrGroup: string;
      fallbackFontBadge: string;
      fallbackActiveBanner: (name: string) => string;
      glyphProbeHeading: string;
      glyphProbeDescription: string;
      probeFontLabel: string;
      probeInputLabel: string;
      probeInputPlaceholder: string;
      runGlyphProbe: string;
      glyphPrimary: string;
      glyphFallback: string;
      glyphMissing: string;
      probeSummary: (primary: number, fallback: number, missing: number) => string;
      checkAndReplaceBtn: string;
      deleteBtn: string;
      uploadDialogTitle: string;
      batchUploadDialogTitle: string;
      selectFileLabel: string;
      selectMultipleFilesLabel: string;
      assetNameLabel: string;
      tagsInputLabel: string;
      categoryGroupLabel: string;
      fallbackFontCheckbox: string;
      confirmUpload: string;
      uploadSuccessTitle: string;
      replaceDialogTitle: string;
      refsSummaryTitle: string;
      refsNoneText: string;
      refsTemplateCount: (count: number) => string;
      replacementFileLabel: string;
      confirmAtomicReplace: string;
      replaceSuccessTitle: string;
      previousHashPreserved: (oldHash: string, newHash: string) => string;
      deleteDialogTitle: string;
      deleteConfirmText: string;
      deleteInUseGuidance: string;
      deleteSuccessTitle: string;
    };
  };
  assistant: {
    drawerTitle: string;
    drawerAriaLabel: string;
    tagline: string;
    taglineDescription: string;
    openStandalone: string;
    dockToSide: string;
    closeDrawer: string;
    toggleCollabPanel: string;
    backToChat: string;
    openGovernance: string;
    mountedToolsBadge: (active: number, total: number) => string;
    trackLabelLive: string;
    trackLabelWorkspace: (id: string) => string;
    includePageContextLabel: string;
    includePageContextTooltip: (route: string) => string;
    addPageContextLabel: string;
    composerAriaLabel: string;
    composerInputLabel: string;
    composerPlaceholder: string;
    composerAttachmentPlaceholder: string;
    composerAttachTable: string;
    composerAttachTableTooltip: string;
    composerAttachDoc: string;
    composerAttachDocTooltip: string;
    composerSelectTableFile: string;
    composerSelectDocFile: string;
    composerRemoveAttachment: string;
    composerSend: string;
    composerSendTooltip: string;
    codeModeTitle: string;
    codeModeSummary: (count: number) => string;
    sessionFileLabel: (name: string) => string;
    sessionFileDownloadCurrent: (rev: number) => string;
    sessionFileRollbackV1Btn: string;
    knowledgeCitationsHeader: (count: number) => string;
    knowledgeModeHybridRrf: string;
    knowledgeModeLexical: string;
    knowledgeVerifyBtn: string;
    knowledgeVerifiedBannerTitle: (locator: string) => string;
    composerStop: string;
    composerStopTooltip: string;
    composerSteer: string;
    composerSteerTooltip: string;
    composerInvalidTableFile: string;
    composerInvalidDocFile: string;
    uploadingAttachment: string;
    greetingDivider: (profileName: string) => string;
    greetingMarkdown: (activeCount: number) => string;
    toolCallsGroupLabel: (count: number) => string;
    attachmentPrefix: (fileName: string) => string;
    navCardHint: string;
    runCancelledNotice: string;
    runErrorPrefix: string;
    streamingLabel: string;
    noPermissionNotice: string;
    workspacePlaceholderTitle: string;
    workspacePlaceholderSubtitle: string;
    workspacePlaceholderBody: string;
    workspace: {
      title: string;
      returnToConsole: string;
      quickReturnOverview: string;
      quickReturnStops: string;
      quickReturnLines: string;
      quickReturnWorkspaces: string;
      quickReturnBatches: string;
      quickReturnTemplates: string;
      toggleSessionsCollapse: string;
      toggleSessionsExpand: string;
      toggleCollabCollapse: string;
      toggleCollabExpand: string;
      sessionsHeading: string;
      sessionsLandmark: string;
      collabLandmark: string;
      newSessionBtn: string;
      newSessionDefaultTitle: string;
      searchPlaceholder: string;
      searchAriaLabel: string;
      scopeLabel: string;
      scopeAll: string;
      scopeActive: string;
      scopeArchived: string;
      groupPinned: string;
      groupRecent: string;
      groupArchived: string;
      emptySessions: string;
      emptySearch: string;
      emptyArchived: string;
      turnsCount: (count: number) => string;
      sessionActionsAria: (title: string) => string;
      actionPin: string;
      actionUnpin: string;
      actionRename: string;
      actionExportMd: string;
      actionArchive: string;
      actionUnarchive: string;
      actionDelete: string;
      renameInputLabel: string;
      renameSave: string;
      renameCancel: string;
      deleteConfirmTitle: string;
      deleteConfirmBody: (title: string) => string;
      deleteConfirmBtn: string;
      deleteCancelBtn: string;
      exportSuccessNotice: (title: string) => string;
      onboardingHeading: string;
      onboardingSubtitle: (activeTools: number) => string;
      starterPromptsHeading: string;
      starterPromptR13Title: string;
      starterPromptR13Text: string;
      starterPromptWorkspaceTitle: string;
      starterPromptWorkspaceText: string;
      starterPromptProductionTitle: string;
      starterPromptProductionText: string;
      starterPromptTemplateTitle: string;
      starterPromptTemplateText: string;
      starterPromptOverviewTitle: string;
      starterPromptOverviewText: string;
      contextHintCompact: string;
      contextHintFull: string;
    };
    pipeline: {
      cardTitle: string;
      stageUploading: string;
      stageExtracting: string;
      stageExtracted: string;
      stagePreviewing: string;
      stagePreviewed: string;
      stageCommitting: string;
      stageCommitted: string;
      stageError: string;
      stepStage: string;
      stepSandbox: string;
      stepPreview: string;
      stepCommit: string;
      datasetLabel: string;
      datasetStops: string;
      datasetLines: string;
      datasetPatterns: string;
      datasetPlacements: string;
      targetTrackLabel: string;
      liveOptionLabel: string;
      ocrModeVlm: string;
      visionNotExecuted: string;
      visionPending: (test: boolean, sent: number) => string;
      visionSummary: (test: boolean, sent: number, used: number, credits: number) => string;
      visionPage: (page: number, status: string, ok: boolean, differs: boolean, reason?: string | null) => string;
      uploadReviewedTable: string;
      reviewNotice: string;
      reviewNoticeConfirm: string;
      documentSources: Record<string, string>;
      reviewReasons: Record<string, string>;
      ocrModeOffline: string;
      sandboxJobMeta: (jobId: string, kind: string) => string;
      lowConfidenceBannerTitle: (count: number) => string;
      lowConfidenceBannerDesc: string;
      lowConfidenceBadge: (confidencePct: number) => string;
      lowConfidencePageRow: (pageNo?: number, rowIndex?: number, field?: string) => string;
      lowConfidenceConfirmLabel: string;
      runPreviewBtn: string;
      recheckPreviewBtn: string;
      replaceFileBtn: string;
      commitBtn: string;
      previewSummary: (total: number, valid: number, errors: number, create: number, update: number) => string;
      previewErrorsHeading: (count: number) => string;
      previewErrorLocation: (row: number, column: string) => string;
      commitSuccessTitle: string;
      commitSuccessBody: (created: number, updated: number, unchanged: number) => string;
      liveBatchWarning: string;
    };
    workspaceRecovery: {
      title: string;
      description: string;
      selectExistingHeading: string;
      selectWorkspaceBtn: string;
      selectedBadge: string;
      createSectionHeading: string;
      nameLabel: string;
      namePlaceholder: string;
      effectiveDateLabel: string;
      createAndSelectBtn: string;
      openWorkspacesBtn: string;
      missingPermissionNotice: string;
    };
    stream: {
      toolCallsL0Badge: string;
      toolCallsApprovalBadge: string;
      stateDeltaBadge: (count: number) => string;
      stateDeltaDetail: (target: string, baseRev: number, opCount: number) => string;
      stepUpTitle: string;
      stepUpDescription: string;
      stepUpOpenAuthBtn: string;
      stepUpRecheckBtn: string;
      stepUpDismissBtn: string;
      reconnectingBadge: (attempt: number) => string;
      steerAppliedBadge: (instruction: string) => string;
      usageMetricsSummary: (params: {
        inputTokens: number;
        outputTokens: number;
        cacheReadTokens: number;
        cacheWriteTokens: number;
        reasoningTokens: number;
        cacheHitRatePct: number;
      }) => string;
      charged: (credits: string) => string;
      localUsage: (credits: number) => string;
      pendingCharge: string;
      unknownCharge: string;
    };
    collab: {
      viewLabel: string;
      contentLabel: string;
      tabOverview: string;
      tabTrace: string;
      tabCaps: string;
      tabChanges: string;
      metricsHeading: string;
      turnsAndToolsLabel: string;
      turnsAndToolsValue: (turns: number, tools: number) => string;
      pendingApprovalsLabel: string;
      approvedApprovalsLabel: string;
      committedChangesLabel: string;
      credits24hLabel: string;
      creditsRemaining: (value: number) => string;
      creditsLoading: string;
      creditsExhausted: string;
      creditsRestricted: string;
      creditsUnknown: string;
      personalUsageLink: string;
      personalUsageHint: string;
      creditsValueLabel: (used: number, limit: number) => string;
      sessionCreditsLabel: string;
      traceHeading: string;
      traceIdLabel: string;
      traceEmpty: string;
      capsHeading: (active: number, total: number) => string;
      activeToolsetLabel: string;
      sopHeading: string;
      routeContextLabel: string;
      mountedToolsHeading: string;
      noMountedTools: string;
      openToolCatalogBtn: string;
      changesHeading: string;
      changesEmpty: string;
      viewAuditLogsBtn: string;
    };
  };
  approvalCard: {
    riskL1: string;
    riskL2: string;
    statusPending: string;
    statusPendingExternalCiba: string;
    statusApproved: string;
    statusConsumed: string;
    statusRejected: string;
    statusExpired: string;
    statusInvalidated: string;
    lockedTargetLabel: string;
    targetTrackLabel: string;
    targetIdLabel: string;
    baseRevLabel: string;
    digestLabel: string;
    sourceLabel: string;
    sourceNative: string;
    sourceExternalMcp: string;
    trackLive: string;
    trackWorkspace: (workspaceId: string) => string;
    trackDriftWarningTitle: string;
    trackDriftWarningBody: (lockedTrack: string, currentTrack: string) => string;
    unchangedSuffix: string;
    checkPassed: string;
    checkFailed: string;
    aal2RequiredBadge: string;
    dualAuditFooter: string;
    approveBtn: string;
    rejectBtn: string;
    reprepareBtn: string;
    openGovernanceBtn: string;
    openPreviewBtn: string;
    invalidationReasonLabel: string;
    approvedNotice: string;
    rejectedNotice: string;
    repreparedNotice: string;
  };
  agentGovernance: {
    title: string;
    subtitle: string;
    navLabel: string;
    backBtn: string;
    openAuditLogsBtn: string;
    refreshBtn: string;
    retryBtn: string;
    loadingText: string;
    placeholderTitle: string;
    placeholderBody: string;
    sections: {
      approvals: { label: string; description: string };
      externalMcp: { label: string; description: string };
      policy: { label: string; description: string };
      tools: { label: string; description: string };
      evals: { label: string; description: string };
    };
    approvals: {
      filterPending: (count: number) => string;
      filterAll: (count: number) => string;
      riskFilterLabel: string;
      riskAll: string;
      riskL1: string;
      riskL2: string;
      channelFilterLabel: string;
      channelAll: string;
      channelNative: string;
      channelExternalMcp: string;
      searchPlaceholder: string;
      scopedToSelfBannerTitle: string;
      scopedToSelfBannerBody: string;
      emptyPendingTitle: string;
      emptyPendingDesc: string;
      emptyAllTitle: string;
      emptyAllDesc: string;
      riskBadgeL1: string;
      riskBadgeL2: string;
      sourceNativeBadge: string;
      sourceExternalMcpBadge: (actSub: string) => string;
      modeCibaBadge: string;
      repreparedFromBadge: (prevId: string) => string;
      trackLive: string;
      trackWorkspace: (wsId: string) => string;
      trackGlobal: string;
      statusPending: string;
      statusPendingExternalCiba: string;
      statusApproved: string;
      statusConsumed: string;
      statusDenied: string;
      statusExpired: string;
      statusInvalidated: string;
      requesterLabel: string;
      agentLabel: string;
      targetTrackLabel: string;
      baseRevLabel: string;
      ticketRevLabel: string;
      digestLabel: string;
      expiresAtLabel: string;
      diffHeading: string;
      checksHeading: string;
      noDiffChanges: string;
      checkTrackLocked: (track: string) => string;
      checkDigestFrozen: string;
      checkNotExpired: string;
      checkExpired: string;
      checkRevAligned: (rev: string) => string;
      checkRevDrifted: (expected: number, current: number) => string;
      cibaNotice: string;
      decisionReasonPlaceholder: string;
      previewBtn: string;
      approveBtn: string;
      rejectBtn: string;
      reprepareBtn: string;
      decidedFooter: (by: string, acr: string, at: string) => string;
      invalidationPrefix: string;
      approvedNoticeTitle: string;
      approvedNoticeDesc: (op: string, replayed: boolean) => string;
      deniedNoticeTitle: string;
      deniedNoticeDesc: (id: string) => string;
      repreparedNoticeTitle: string;
      repreparedNoticeDesc: (newId: string, revText: string) => string;
      stepUpTitle: (acr: string) => string;
      stepUpDesc: string;
      startStepUpBtn: string;
      recheckSessionBtn: string;
      stepUpLinkIntro: string;
      stepUpLinkLabel: string;
      previewDialogTitle: string;
      previewDialogSubtitle: (id: string) => string;
      previewReadOnlyBadge: string;
      previewLiveSnapshotHeading: string;
      previewRepreparedFromHeading: string;
      previewLinkedAuditsHeading: string;
      previewNoLinkedAudits: string;
      previewTargetValid: string;
      previewTargetInvalid: (reason: string) => string;
      closeBtn: string;
    };
    mcp: {
      serverTitle: string;
      serverStatusOnline: string;
      serverProtocolBadge: string;
      serverToolsBadge: (count: number) => string;
      copyEndpointBtn: string;
      endpointCopiedTitle: string;
      endpointCopiedDesc: (url: string) => string;
      serverSummary: string;
      rfc9728Heading: string;
      rfc9728ResourceLabel: string;
      rfc9728AuthServersLabel: string;
      rfc9728ScopesLabel: string;
      rfc9728BearerLabel: string;
      rfc9728Unavailable: string;
      configCardTitle: string;
      copyJsonBtn: string;
      jsonCopiedTitle: string;
      jsonCopiedDesc: (target: string) => string;
      targetLabel: string;
      targetClaude: string;
      targetCursor: string;
      targetQoder: string;
      targetGeneric: string;
      zeroSecretHint: string;
      sandboxCardTitle: string;
      sandboxCardDesc: string;
      sandboxClientLabel: string;
      sandboxBearerTrigger: string;
      sandboxBearerLabel: string;
      sandboxBearerPlaceholder: string;
      sandboxBearerHint: string;
      sandboxBtnInit: string;
      sandboxBtnToolsList: string;
      sandboxBtnL0Scan: string;
      sandboxBtnL2Config: string;
      sandboxResultApprovalTitle: string;
      sandboxPlanDenied: string;
      sandboxResultErrorTitle: string;
      sandboxResultOkTitle: string;
      sandboxJumpApprovalBtn: string;
      sandboxRawResponseLabel: string;
      agentsHeading: string;
      agentsCountMeta: (count: number) => string;
      agentsReadOnlyTitle: string;
      agentsReadOnlyDesc: string;
      agentsManageInGtaBtn: string;
      agentsManageInGtaNoticeTitle: string;
      agentsManageInGtaNoticeDesc: string;
      agentsFeatureBuiltIn: (enabled: boolean) => string;
      agentsFeatureExternalMcp: (enabled: boolean) => string;
      agentsEmptyTitle: string;
      agentsEmptyDesc: string;
      colAgentIdentity: string;
      colAgentClass: string;
      colAgentSponsor: string;
      colAgentStatus: string;
      colAgentRuns: string;
      colAgentLastSeen: string;
      classFirstParty: string;
      classTenantAgent: string;
      statusActive: string;
      statusDisabledByEntitlement: string;
      statusObserved: string;
    };
    runGate: {
      allowL1WorkspaceAuto: string;
      allowL1WorkspaceAutoDesc: string;
      concurrencySoftLimit: string;
      credits24hSoftLimit: string;
      creditsProgressLabel: string;
      creditsWarningHint: string;
      scanOcrMode: string;
      scanOcrModeDesc: string;
      scanOcrControlledVlm: string;
      scanOcrOfflineOnly: string;
      immutableGroupHeading: string;
      configurableGroupHeading: string;
      lockedBadge: string;
      forceWorkspaceImmutable: string;
      forceWorkspaceImmutableDesc: string;
      l2ApprovalImmutable: string;
      l2ApprovalImmutableDesc: string;
      redactSecretsImmutable: string;
      redactSecretsImmutableDesc: string;
      readOnlyBannerTitle: string;
      highRiskAuditNote: string;
      unsavedChanges: string;
      syncedLabel: string;
      resetBtn: string;
      saveBtn: string;
      savedNoticeTitle: string;
      savedNoticeDesc: (rev: number) => string;
      reloadLatestBtn: string;
      concurrencyUnit: string;
    };
    toolCatalog: {
      quotaTitle: string;
      verifyGateTitle: string;
      verifyGateBadge: string;
      verifyGatePassToken: string;
      verifyGateSummary: (drifts: number, m6Leaks: number, maxSize: number, actions: number) => string;
      quotaDeferredMeta: (count: number) => string;
      deferredM6Heading: string;
      deferredM6Trigger: (count: number) => string;
      routeToolsetsHeading: string;
      showAllToolsBtn: (count: number) => string;
      toolsetCatalogBadge: (count: number) => string;
      toolsetGrantedBadge: (granted: number, total: number) => string;
      filterBtn: string;
      selectedBtn: string;
      tableHeading: (shown: number, total: number) => string;
      searchPlaceholder: string;
      tierAll: string;
      tierL0: string;
      tierL1: string;
      tierL2: string;
      colOperation: string;
      colRiskTier: string;
      colTrackPolicy: string;
      colPermissions: string;
      riskL0Label: string;
      riskL1Label: string;
      riskL2Label: string;
      auxReadOnlyBadge: string;
      permGranted: string;
      permNotGranted: string;
      trackForceWorkspace: string;
      trackFollowTrack: string;
      trackTemplateDraft: string;
      trackBatchDraft: string;
      trackTenantGlobal: string;
      trackReadTrack: string;
      colDeferredSlot: string;
      colDeferredName: string;
      colDeferredTier: string;
      colDeferredStatus: string;
      deferredBadge: string;
    };
    evals: {
      passRateLabel: string;
      passRateCasesSub: (passed: number, total: number) => string;
      zeroUnauthorizedLabel: string;
      zeroUnauthorizedPass: string;
      zeroUnauthorizedFail: (count: number) => string;
      workspaceRoutingLabel: string;
      workspaceRoutingSub: string;
      l2UnapprovedLabel: string;
      studioTokensLabel: string;
      creditsAndLatencyLabel: string;
      creditsAndLatencySub: (tokens: number | null, durationSec: string) => string;
      runsHeading: (count: number) => string;
      suitesHeading: (count: number) => string;
      emptyTitle: string;
      emptyDesc: string;
      colSuiteVersion: string;
      colModelPrompt: string;
      colPassProgress: string;
      colRedlines: string;
      colCostLatency: string;
      colSuiteName: string;
      unauthorizedWritesMeta: (count: number) => string;
      workspaceRateMeta: (pct: number) => string;
    };
  };
}

const ZH_MESSAGES: ConsoleMessages = {
  brandName: 'Busbox 运营台',
  brandSubtitle: '公交线网主数据生产控制台',
  nav: {
    groupWorkbench: '工作台',
    overview: '运营总览',
    groupOperations: '核心作业',
    groupPlanning: '资产与规划',
    groupNetwork: 'M1 线网与主数据',
    masterData: '基础资料',
    stops: '站点管理',
    lines: '线路与走向',
    signs: '站牌排线',
    productionQueue: '待制版池',
    batches: '制版批次',
    deliveries: '交付台账',
    workspaces: '变更工作空间',
    shelves: '站架规格库',
    groupDesign: '模板与设计',
    templates: '模板库',
    schemas: '数据定义',
    resources: '资源库',
    tokens: '设计令牌',
    groupGovernance: '系统与审计',
    settings: '系统配置与权限',
    auditLogs: '双主体审计',
    agentGovernance: 'Agent 治理与审批',
    assistant: 'Busbox Agent',
    assistantDrawer: 'Busbox 助手',
    assistantShortcut: 'Ctrl+J',
    expandNav: '展开导航',
    liveTrack: 'Live 正式库',
    workspaceTrackPrefix: '工作空间',
    workspaceBannerPrefix: '当前编辑轨道：变更工作空间',
    switchToLive: '切回 Live',
    languageLabel: '界面语言',
    themeLight: '浅色模式',
    themeDark: '深色模式',
    refreshSession: '刷新会话',
    signOut: '退出登录',
    tenantLabel: '租户',
    sessionVer: '会话版本',
  },
  auth: {
    loading: '正在校验同源 BFF 登录会话…',
    signInTitle: '请通过组织单点登录进入 Busbox 控制台',
    signInDescription:
      '本控制台采用同源 HttpOnly BFF 会话，浏览器端不保存任何明文令牌。点击下方链接跳转至认证中心完成登录。',
    signInAction: '前往组织单点登录',
    retryAction: '重试会话检查',
    sessionRefreshed: '同源会话已静默续期，业务数据缓存保持就绪',
    signedOutTitle: '您已安全退出当前会话',
    signedOutDescription: '本地会话凭证已清除，可随时重新登录。',
  },
  common: {
    searchPlaceholder: '输入关键词检索…',
    moreFilters: '筛选',
    filterTitle: '筛选条件',
    reset: '重置',
    done: '完成',
    clearAll: '清空全部',
    create: '新增',
    edit: '编辑',
    save: '保存',
    cancel: '取消',
    delete: '删除',
    confirmDelete: '确认删除',
    enable: '启用',
    disable: '停用',
    restore: '恢复',
    enabled: '启用',
    disabled: '停用',
    all: '全部',
    status: '状态',
    actions: '操作',
    loading: '正在加载数据…',
    emptyTitle: '暂无符合条件的记录',
    emptyDescription: '可调整筛选条件或点击上方按钮新增记录。',
    systemPreset: '系统预置',
    noPermission: '当前账号缺少写入权限',
    totalItems: count => `共 ${count} 条`,
  },
  masterData: {
    title: '基础资料',
    subtitle: '维护行政区划、空间自动吸附地标、地铁线网、多语言码表、三级动态扩展字段与公交公司档案。',
    navLabel: '基础资料分区',
    backToMenu: '返回分区目录',
    sections: {
      regions: {
        label: '行政区划',
        description:
          '维护市 / 行政区 / 街道三级层级词典，支持跨区迁移、多选批量删除与站点引用保护（REGION_IN_USE）。',
      },
      landmarks: {
        label: '地标与类别',
        description:
          '管理最多 20 个地标大类（升序优先级 1 最高）与多入口空间自动吸附地标及独立辐射半径（1–9999 米）。',
      },
      metro: {
        label: '地铁线网',
        description:
          '配置地铁线号、标准 #RRGGBB 标识色及有序关联地铁类别地标，驱动站点地铁换乘自动派生。',
      },
      'code-tables': {
        label: '多语言码表',
        description:
          '按当前界面语言单语渲染受控枚举标签，既有编码一经创建不可修改，系统预置项受保护不可删除。',
      },
      'custom-fields': {
        label: '动态扩展字段',
        description:
          '管理站点、线路、路径站三级扩展字段（文本、数字、码表下拉、标签数组），软禁用保留历史数据且支持恢复。',
      },
      companies: {
        label: '公交公司档案',
        description:
          '维护公交运营公司多语言档案与字符串服务热线（完整保留前导零与短横线），删除受线路引用保护（COMPANY_IN_USE）。',
      },
    },
  },
  m3: {
    templates: {
      title: '模板库',
      subtitle: '管理整版站牌、分片插片、线路核稿与可复用子组件模板，支持毫米级精度校验、微缩预览与一键进入工作室。',
      openTokens: '设计令牌与多主题',
      openSchemas: '查看数据定义',
      openResources: '管理资源库',
      readyNotice: '模板库已就绪。',
      newTemplate: '新建模板',
      kindAll: '全部类别',
      viewCards: '卡片视图',
      viewTable: '台账视图',
      widthFilterPlaceholder: '宽度 mm',
      heightFilterPlaceholder: '高度 mm',
      archivedActive: '在用模板',
      archivedOnly: '已归档',
      archivedAll: '全部状态',
      openStudio: '进入工作室',
      cloneAction: '克隆',
      archiveAction: '归档',
      restoreAction: '恢复',
      publishAction: '发布版本',
      deleteAction: '删除',
      impactAction: '影响评估',
      unpublishedDraftBadge: '未发布草稿',
      pendingAdaptationBadge: '待适配 · 暂停制版',
      archivedBadge: '已归档',
      versionPill: v => `v${v}`,
      m2RefsPill: count => `M2 引用 ${count}`,
      colTemplate: '模板名称',
      colKind: '模板类别',
      colDimensions: '物理尺寸 (mm)',
      colStatus: '版本与状态',
      colRefs: '引用与操作',
      createDialogTitle: '新建公交站牌模板',
      nameLabel: '模板名称',
      descriptionLabel: '用途说明',
      kindLabel: '模板类别',
      schemaLabel: '绑定数据定义',
      widthMmLabel: '宽度 (mm，最多 3 位小数)',
      heightMmLabel: '高度 (mm，最多 3 位小数)',
      bleedMmLabel: '出血位 (mm)',
      defaultDpiLabel: '默认印刷 DPI',
      cropMarksLabel: '包含印刷裁切线',
      confirmCreate: '确认创建模板',
      createSuccess: '新模板已创建并生成初始草稿',
      cloneSuccess: '已克隆为新模板草稿',
      archiveSuccess: '模板已软归档（历史制版归档不受影响）',
      restoreSuccess: '模板已从归档恢复',
      publishSuccess: v => `模板已原子发布不可变版本 v${v}`,
      deleteDialogTitle: '确认删除模板',
      deleteConfirmBody: '仅无任何站架规格、物理站牌、槽位、父模板、发布版本或归档快照引用时允许物理删除。',
      deleteInUseGuidance: '检测到模板存在下方依赖引用，物理删除已拦截；建议改为「软归档」以保护生产和历史重放。',
      softArchiveInstead: '改为软归档',
      deleteSuccess: '模板已删除',
      impactDialogTitle: '模板发布依赖影响评估',
      impactSummary: (candidate, impacted, zeroDiff) =>
        `扫描候选站牌 ${candidate} 面：可见变化 ${impacted} 面 · 零差异跳过 ${zeroDiff} 面`,
    },
    studio: {
      backToTemplates: '返回模板库',
      returnToSchemas: '返回数据定义并重新核对',
      modeDesign: '设计态',
      modeWireframe: '线框态',
      dataSourceLabel: '预览数据源',
      themeLabel: 'DTCG 主题',
      undo: '撤销',
      redo: '重做',
      exportProof: '单牌打样导出',
      exportSvg: '导出矢量 SVG',
      exportPng: '导出印刷 PNG',
      exportJpeg: '导出 JFIF JPEG',
      exportPdf: '导出印刷 PDF/X-4',
      saveDraft: '保存草稿',
      publishVersion: '发布版本',
      unpublishedChanges: '未发布改动',
      savedStatus: '已同步',
      pendingAdaptationBadge: '待适配 · 暂停制版',
      revConflictTitle: '检测到草稿版本冲突',
      revConflictBody: '其他会话已更新此模板草稿。为防止覆盖他人修改，请先重新加载最新草稿后再应用您的调整。',
      reloadLatest: '重新加载最新草稿',
      tabLayers: '图层结构',
      tabDataFields: '数据与字段',
      filterLayersPlaceholder: '搜索图层名称或标识…',
      filterFieldsPlaceholder: '搜索字段路径或业务名…',
      dragFieldHint: '拖拽任意字段卡到中央画布即可生成绑定文本或数组循环节点',
      insertToCanvas: '放入画布',
      actionShow: '显示',
      actionHide: '隐藏',
      actionWrap: '包进容器',
      actionDuplicate: '复制',
      actionDelete: '删除',
      toolSelect: '选择 (V)',
      toolPan: '抓手平移 (H)',
      toolText: '新建文本 (T)',
      toolContainer: '新建容器',
      toolOverlay: '浮层角标',
      toolFit: '一键适配 (Shift+1)',
      overlayDragHint: '仅浮层节点支持画布直拖毫米坐标，流式节点由容器排版自动定位',
      drawerSandbox: '样例沙箱',
      drawerDiagnostics: '静态校验定位',
      drawerPatch: '改动 Patch',
      drawerDsl: 'DSL 2.1',
      sandboxApply: '应用沙箱数据',
      sandboxInvalidJson: '样例 JSON 格式无效，请检查语法。',
      noDiagnostics: '当前模板无静态校验问题。',
      noPendingPatch: '当前草稿与服务端基线无未保存差异。',
      inspectorHeading: '节点属性检查器',
      inspectorNodeKind: '节点类型',
      inspectorNodeId: '节点标识',
      inspectorNodeName: '显示名称',
      inspectorPositionMode: '定位模式',
      inspectorOverlayCoords: '浮层毫米坐标 (X / Y mm)',
      inspectorTextPreview: '绑定表达式 / 文本内容',
      inspectorExtensionHint: '右栏已预留 DSL 2.1 深度可视化检查器与条件规则扩展位。',
      locatedFieldBanner: fieldPath => `已定位字段引用：${fieldPath}（返回数据定义页时将保留您的未提交提案）`,
      exportReadyTitle: fmt => `已导出无选区框单牌打样文件（${fmt}）`,
      saveSuccessTitle: '草稿已通过 RFC 6902 Patch 保存',
      publishSuccessTitle: v => `模板已发布不可变版本 v${v}`,
      wasmRenderLabel: ms => `WASM ${ms.toFixed(1)} ms`,
      boardHashLabel: '渲染指纹',
      derivedSectionTitle: '派生变量',
      addDerivedButton: '新建派生',
      toolLoop: '新建循环',
      toolImage: '插入图片',
      toolSubtemplate: '插入子组件',
      toolSwitchTemplate: '条件切版',
      toolQrcode: '二维码',
      toolBarcode: '条形码',
      toolToggleBleed: '出血线',
      toolToggleSelectionBox: '选框',
      stateDefaultPill: '默认态',
      stateAddPill: '+ 状态',
      stateConditionLabel: '触发条件规则',
      stateOverridesHeading: '条件态外观覆盖',
      stateRemoveButton: '删除此状态',
      artboardPresetHeading: '公交画板常用尺寸快选',
      artboardSizeHeading: '精确画板物理尺寸 (mm)',
      artboardWidthLabel: '画板宽度 (mm)',
      artboardHeightLabel: '画板高度 (mm)',
      containerModeHeading: '排布模式',
      containerModeRow: '横排',
      containerModeColumn: '纵排',
      containerModeGrid: '网格',
      containerModeOverlay: '浮层',
      alignMatrixHeading: '九宫格对齐',
      overlaySnapHeading: '浮层四角吸附',
      snapTopLeft: '左上角',
      snapTopRight: '右上角',
      snapBottomLeft: '左下角',
      snapBottomRight: '右下角',
      collapseEmptyTracksLabel: '空轨自动收起',
      simulateEmptyTrackBtn: '一键试看空轨收起',
      simulateEmptyTrackActive: '试看中：空轨已折叠',
      typographyHeading: '站表排向与字形适配',
      orientationHeading: '文字排向预设',
      orientHorizontal: '横排',
      orientVertical: '竖排',
      verticalLatinHeading: '竖排拉丁/数字策略',
      latinUpright: '字符直立',
      latinRotateRun: '整段旋转 90°',
      inkFitLabel: '墨迹拟合紧缩（Ink Fit）',
      shrinkGroupLabel: '联动缩字组',
      shrinkGroupNone: '不加入联动组',
      shrinkGroupLinkedBadge: (count, scale) =>
        scale !== undefined
          ? `联动 ${count} 处 · 当前字号 ${scale.toFixed(1)} mm`
          : `同组联动 ${count} 处`,
      spansHeading: '所见即所得富文本与变量胶囊',
      addTextSpanBtn: '+ 静态文字',
      addFieldPillBtn: '+ 数据字段',
      addDerivedPillBtn: '+ 派生变量',
      addCustomCelPillBtn: '+ 手写公式',
      spanWeightLabel: '字重',
      spanRemoveBtn: '移除分段',
      swatchFillHeading: '印刷色板（背景填充）',
      swatchTextColorHeading: '印刷色板（文字颜色）',
      swatchNoTokens: '当前未加载设计令牌色板。',
      visibilityRuleHeading: '显隐条件规则',
      loopSettingsHeading: '列表循环设置',
      loopListExprLabel: '循环数据列表',
      loopItemVarLabel: '单项变量名',
      loopFilterHeading: '循环过滤规则',
      loopSliceStartLabel: '起始序号',
      loopSliceEndLabel: '结束序号',
      subtemplateHeading: '子组件与显式参数绑定',
      subtemplateTargetLabel: '目标子组件',
      subtemplateDataLabel: '数据游标表达式',
      subtemplateArgsHeading: '显式传入参数 (args)',
      subtemplateAddArgBtn: '+ 新增参数',
      switchTemplateHeading: '条件切版分支',
      switchAddBranchBtn: '+ 新增切版分支',
      switchDefaultTargetLabel: '兜底默认模板',
      codePayloadLabel: '码值内容 / 表达式',
      qrEccLabel: '容错等级',
      barcodeSymbologyLabel: '条码制式',
      ruleVisualMode: '可视化规则',
      ruleCelMode: 'CEL 源码',
      ruleCombinatorAnd: '满足全部（且）',
      ruleCombinatorOr: '满足任一（或）',
      ruleAddClauseBtn: '+ 添加条件',
      ruleFieldLabel: '判断字段',
      ruleOperatorLabel: '条件关系',
      ruleRightModeLiteral: '固定值',
      ruleRightModeField: '对比字段',
      ruleValueLabel: '比较值',
      ruleLockedBanner: '当前为复杂 CEL 公式，已自动锁定源码模式以完整保留语义。',
      ruleRunTrialBtn: '试算命中',
      ruleHitMatch: '命中条件',
      ruleHitNoMatch: '未命中',
      derivedModalTitleCreate: '新建派生计算变量',
      derivedModalTitleEdit: '编辑派生计算变量',
      derivedPaneScope: '1. 作用域与名称',
      derivedPaneFormula: '2. 计算公式配置',
      derivedPaneTrial: '3. 选行实时试算',
      derivedVarNameLabel: '变量名称',
      derivedDescLabel: '业务说明',
      derivedScopeLabel: '计算作用域',
      derivedScopeUnit: '整牌 / 单件 (unit)',
      derivedScopePlacement: '当前线路排位 (placement)',
      derivedScopeVisit: '当前经停站点 (visit)',
      derivedScopeItem: '当前列表项 (item)',
      derivedFormulaModeVisual: '可视化公式',
      derivedFormulaModeCel: 'CEL 源码',
      derivedQuickTemplateLabel: '常用公交公式模板',
      derivedCursorRouteLabel: '试算排位（线路）',
      derivedCursorStopLabel: '试算经停（站点）',
      derivedRunTrialBtn: '执行选行试算',
      derivedInferredTypeLabel: '推导类型',
      derivedInputPathsLabel: '输入依赖路径',
      derivedOutputLabel: '试算结果',
      derivedReferencesHeading: count => `当前被 ${count} 处表达式引用`,
      derivedDeleteBlockedMsg: '该派生变量仍被下方位置引用，禁止直接删除；请先移除引用或直接改名。',
      derivedDeleteBtn: '删除派生变量',
      derivedSaveBtn: '保存派生变量',
      derivedRenameNotice: (oldName, newName, count) =>
        `已将 derived.${oldName} 同步改名为 derived.${newName}（共更新 ${count} 处引用）`,
      adaptCheckAndUseBtn: '检查并使用当前字段',
      adaptBannerTitle: '模板处于「待适配 · 暂停制版」状态',
      adaptBannerDescription: '底层字段已变更，请先定位修复或点击「检查并使用当前字段」自动重映射明确改名，并在发布新版本后解除暂停。',
      adaptLocateBtn: '定位引用',
      adaptAppliedStillPaused: count =>
        `已自动适配 ${count} 处字段引用并更新草稿；模板仍保持「待适配 · 暂停制版」，直至发布新版通过校验后自动恢复。`,
      adaptRenameFromLabel: '原字段键',
      adaptRenameToLabel: '新字段键',
      colorModeLabel: '色彩模式',
      colorModeDtcg: 'DTCG 印刷令牌',
      colorModeHex: '直填 Hex',
      hexInputLabel: '十六进制色值 (#RRGGBB)',
      hexInputPlaceholder: '#0E4A8C',
      hexNativePickerLabel: '打开色盘选色',
      hexApplyBtn: '应用色值',
      hexInvalidError: '请输入合法的 #RRGGBB 或 #RRGGBBAA 十六进制色值。',
      hexPrintSafetyHint: '直填 Hex 仅用于非专色动态/装饰场景，印刷主色请优先选用 DTCG 印刷令牌以保留 CMYK 与 PANTONE 专色。',
      colorActiveHexBadge: '当前使用直填 Hex',
      propBindTriggerLabel: label => `绑定属性：${label}`,
      propBindDialogTitle: label => `属性数据绑定：${label}`,
      propBindExpectedType: '期望类型',
      propBindExprLabel: '绑定表达式 (CEL)',
      propBindExprPlaceholder: '点选下方字段/派生变量，或输入 Busbox CEL 表达式',
      propBindTabSystem: '系统字段',
      propBindTabDerived: '派生与参数',
      propBindTabCel: '自定义 CEL',
      propBindSearchPlaceholder: '搜索字段名或路径…',
      propBindShowAllTypes: '显示全部类型',
      propBindLivePreview: '实时试算',
      propBindApply: '应用绑定',
      propBindUnbind: '解除绑定',
      propBindUnboundHint: '未绑定时使用静态属性值',
      propBindEmptyCandidates: '当前类型过滤下暂无匹配的数据源。',
      propBindCreateDerived: '新建派生变量 (derived.*)',
      propBindPresetsHeading: '常用表达式快捷模板',
      propBindBoundStripHeading: '已绑定属性',
      agentModeBadge: 'bb-agent · M3_DESIGN_STUDIO (12 工具)',
      localModeBadge: '本地确定性',
      agentToolsetHint: '已挂载 M3_DESIGN_STUDIO 12 工具集（含只读线网与排线查询）',
      agentAccessMissingPermTitle: '云端 bb-agent 权限受限（缺少 busbox.agent.use）',
      agentAccessMissingPermDesc: '当前账号缺少 busbox.agent.use 权限，已停用云端实时 AI 通道；仅可使用本地确定性规则补丁与 48 站压力体检。',
      agentAccessMissingEntTitle: '租户未开启云端 bb-agent（需 busbox.feature.agent）',
      agentAccessMissingEntDesc: '当前租户尚未启用 busbox.feature.agent 商业权益，已停用云端实时 AI 通道；仅可使用本地确定性规则补丁与 48 站压力体检。',
      agentStreamingStatus: 'bb-agent 正在流式分析并生成 RFC 6902 补丁…',
      agentStopRunBtn: '停止生成',
      agentToolTraceHeading: count => `M3_DESIGN_STUDIO 工具调用 (${count})`,
      agentHighlightedNodesLabel: '定位改动节点',
      agentAuditSendToAgentBtn: '交给 bb-agent 修复',
      agentAuditSendToLocalBtn: '转入对话修复',
      agentErrorCreditsExhaustedTitle: 'Agent 24 小时额度已耗尽（AGENT_CREDITS_EXHAUSTED）',
      agentErrorConcurrencyTitle: 'Agent 并发运行数已达上限（AGENT_CONCURRENCY_LIMIT）',
      agentErrorStepLimitTitle: 'Agent 步数或循环熔断触发（AGENT_STEP_LIMIT_EXCEEDED）',
      agentErrorGenericTitle: code => `bb-agent 执行受阻（${code}）`,
      agentApprovalRequiredSummary: '高危动作已冻结并等待人工审批（L1/L2）',
      agentPatchAppliedSummary: count => `bb-agent 已生成 ${count} 处可撤销 RFC 6902 补丁`,
      agentNoPatchCompletedSummary: 'bb-agent 已完成分析与答复',
      agentStepUpTitle: '高危审批需要完成 aal2 阶梯认证',
      agentStepUpDesc: '请先在新窗口完成 MFA 阶梯认证，返回后点击「重新核验」并再次提交审批裁决。',
      agentStepUpOpenBtn: '前往完成 aal2 认证',
      agentStepUpRecheckBtn: '重新核验认证状态',
      agentStepUpDismissBtn: '暂不处理',
    },
    schemas: {
      title: '数据定义',
      subtitle: '管理内置 5+2 套公交权威嵌套契约与租户自定义数据定义，自动投影 M1 三级扩展字段并评估破坏性变更影响。',
      createCustom: '新建自定义定义',
      fieldChangePreview: '字段变更与影响预览',
      kindAll: '全部定义',
      kindBuiltin: '内置权威',
      kindCustom: '租户自定义',
      tabFields: '字段结构',
      tabDrift: 'M1 漂移同步',
      tabJson: 'JSON Schema 源码',
      versionLabel: '发布版本',
      builtinBadge: '内置权威',
      customBadge: '自定义',
      reservedBadge: '预留',
      colPath: '嵌套字段路径',
      colDisplayName: '业务名称',
      colType: '类型',
      colFlags: '属性标记',
      requiredFlag: '必填',
      customFlag: 'M1 扩展',
      driftTitle: 'M1 三级扩展字段与码表投影漂移',
      driftNone: '当前所有内置数据定义均已与 M1 扩展字段及码表完全同步。',
      driftDetected: '检测到 M1 扩展字段或码表存在未同步差异，已按安全变更与破坏性变更分列展示。',
      safeChangesHeading: '安全增量变更',
      breakingChangesHeading: '破坏性变更（需关注下游模板适配）',
      syncPublishBtn: '一键同步发布',
      syncSuccessTitle: '数据定义已同步发布新不可变版本',
      createDialogTitle: '新建租户自定义数据定义',
      slugLabel: '定义标识',
      nameLabel: '定义名称',
      descriptionLabel: '定义说明',
      templateKindLabel: '适用模板类别',
      fieldsLabel: '嵌套字段结构',
      addFieldRow: '添加字段',
      confirmCreate: '确认创建',
      createSuccessTitle: '自定义数据定义已发布',
      proposalDialogTitle: '字段破坏性变更与影响预览',
      proposalRestoredNotice: '已从工作室定位返回并恢复未提交提案，正在基于最新数据重新核对影响范围。',
      targetPathLabel: '变更字段路径',
      actionLabel: '变更动作',
      actionRename: '字段改名',
      actionChangeType: '修改类型',
      actionRemove: '移除字段',
      actionDisable: '停用字段',
      actionTighten: '收紧约束',
      nextPathLabel: '目标新路径',
      nextTypeLabel: '目标新类型',
      nextRequiredLabel: '设为必填字段',
      nextEnumCodesLabel: '允许值列表（逗号分隔）',
      previewImpactBtn: '预览影响范围',
      applyChangeBtn: '确认应用变更',
      discardProposalBtn: '放弃提案',
      affectedTemplatesTitle: '受影响模板与子组件',
      affectedParentsTitle: '级联受影响的父模板',
      affectedRecordsTitle: '正式态与活跃工作空间分列受影响记录',
      liveDistinctLabel: 'Live 正式态独立记录',
      workspaceDistinctLabel: '活跃工作空间独立记录',
      frozenSnapshotsLabel: '已冻结历史归档快照（不受影响，可原样重放）',
      locateReferenceBtn: '定位引用',
      noAffectedTemplates: '当前未命中任何已发布模板引用。',
      applySuccessTitle: '字段变更已应用并更新数据定义版本',
      suspendedCountSummary: (tplCount, parentCount) =>
        `已自动暂停 ${tplCount} 个受影响模板及 ${parentCount} 个父模板制版，待工作室适配发布后恢复。`,
    },
    tokens: {
      title: '设计令牌与多主题',
      subtitle: '遵循 W3C DTCG 2025.10 标准维护品牌 sRGB、印刷 CMYK 四色、PANTONE 专色、排印字阶及多主题覆写矩阵。',
      viewWorkbench: '色板与字阶',
      viewMatrix: '多主题覆写矩阵',
      viewJson: 'W3C DTCG JSON',
      activeThemeLabel: '预览主题',
      activeProductionBadge: '生产生效中',
      saveChanges: '保存令牌集',
      exportDtcg: '导出 DTCG JSON',
      activateTheme: '激活为生产主题',
      addColorToken: '新增颜色令牌',
      addTypographyToken: '新增字阶令牌',
      addThemeVariant: '新增主题覆写',
      colorPaletteHeading: '品牌色板与印刷专色',
      typographyHeading: '排印字阶定义',
      matrixHeading: '多主题覆写对照矩阵',
      colTokenPath: '令牌路径',
      colSrgb: '屏幕 sRGB',
      colCmyk: '印刷 CMYK (%)',
      colSpot: 'PANTONE 专色',
      colFontFamily: '字体族',
      colSizeMm: '字号 (mm)',
      colWeight: '字重',
      colLineHeight: '行高',
      baseThemeCol: '基础默认',
      overrideAction: '覆写',
      inheritLabel: '继承默认',
      editColorDialogTitle: '编辑颜色令牌（sRGB + CMYK + 专色）',
      tokenPathLabel: '令牌路径',
      srgbLabel: 'sRGB 十六进制色值',
      cmykCLabel: '青 C (0–100)',
      cmykMLabel: '品红 M (0–100)',
      cmykYLabel: '黄 Y (0–100)',
      cmykKLabel: '黑 K (0–100)',
      spotColorLabel: 'PANTONE 专色号',
      descriptionLabel: '用途说明',
      editTypoDialogTitle: '编辑排印字阶令牌',
      addThemeDialogTitle: '新增主题覆写方案',
      themeKeyLabel: '主题名称标识',
      activateDialogTitle: '确认激活生产主题',
      activateDialogWarning: '激活后将经强授权保存新旧版本哈希并写入依赖变更事件，系统将自动计算印刷可见变化影响。',
      targetThemeLabel: '目标激活主题',
      confirmActivate: '确认激活生产主题',
      saveSuccessTitle: '设计令牌集已保存',
      activateSuccessTitle: '生产主题已激活生效',
      previousHashLabel: '变更前解析哈希',
      nextHashLabel: '变更后解析哈希',
      changedTokensLabel: '发生变化的令牌路径',
      exportReadyNotice: '已生成标准 W3C DTCG 2025.10 JSON 导出文件。',
    },
    resources: {
      title: '资源库',
      subtitle: '基于 SHA-256 内容寻址管理租户图片素材、字体库（含生僻字缺字探针）与图钉图标，支持引用核查与原子替换。',
      tabImages: '图片素材',
      tabFonts: '字体库',
      tabPinIcons: '图钉图标库',
      uploadAsset: '上传素材',
      batchUploadPins: '批量上传图钉',
      filterByTags: '按标签筛选',
      allGroups: '全部分组',
      colName: '资源名称',
      colMeta: '格式与大小',
      colHash: '内容摘要 (SHA-256)',
      colTagsOrGroup: '标签 / 分组',
      fallbackFontBadge: '思源黑体兜底',
      fallbackActiveBanner: name => `当前租户已配置系统级思源黑体兜底字体：${name}。生僻站名缺字时将自动回退提示。`,
      glyphProbeHeading: '在线生僻站名缺字探针',
      glyphProbeDescription: '输入生僻公交站名实时检测主字体与兜底字体的字形覆盖情况，返回结构化字形兜底与缺字诊断。',
      probeFontLabel: '待检主字体',
      probeInputLabel: '生僻站名测试文本',
      probeInputPlaceholder: '例如：三阳广场·鼋头渚·蠡湖公园',
      runGlyphProbe: '执行缺字探测',
      glyphPrimary: '主字体覆盖',
      glyphFallback: '兜底回退',
      glyphMissing: '缺失字形',
      probeSummary: (primary, fallback, missing) =>
        `主字体覆盖 ${primary} 字 · 兜底回退 ${fallback} 字 · 完全缺字 ${missing} 字`,
      checkAndReplaceBtn: '引用检查 / 原子替换',
      deleteBtn: '删除',
      uploadDialogTitle: '上传资源至私有 CAS 仓库',
      batchUploadDialogTitle: '按目录批量上传图钉图标',
      selectFileLabel: '选择本地文件',
      selectMultipleFilesLabel: '选择一个或多个图标文件',
      assetNameLabel: '资源名称',
      tagsInputLabel: '标签（逗号分隔）',
      categoryGroupLabel: '目录分组',
      fallbackFontCheckbox: '设为租户缺字兜底字体',
      confirmUpload: '确认上传',
      uploadSuccessTitle: '资源已校验并写入 CAS 仓库',
      replaceDialogTitle: '替换前引用检查与原子替换',
      refsSummaryTitle: '当前模板与站牌引用清单',
      refsNoneText: '当前暂无模板或站牌引用该资源。',
      refsTemplateCount: count => `命中 ${count} 处引用`,
      replacementFileLabel: '选择新版本替换文件',
      confirmAtomicReplace: '确认原子替换',
      replaceSuccessTitle: '资源已完成原子替换（旧哈希对象已保留供历史归档重放）',
      previousHashPreserved: (oldHash, newHash) =>
        `原摘要 ${oldHash.slice(0, 12)}… 已保留，现行版本更新为 ${newHash.slice(0, 12)}…`,
      deleteDialogTitle: '确认删除资源',
      deleteConfirmText: '物理删除仅在无任何模板、站架或排位引用时允许执行。',
      deleteInUseGuidance: '该资源仍被下方模板或节点引用，物理删除已拦截；如需更新内容请改用「原子替换」。',
      deleteSuccessTitle: '资源已删除',
    },
  },
  assistant: {
    drawerTitle: 'Busbox 助手',
    drawerAriaLabel: 'Busbox 助手协同抽屉',
    tagline: '只准备，不办理',
    taglineDescription: 'L0 只读自动执行；L1/L2 写操作锁定原目标生成审批卡，经人工确认后写入双主体审计。',
    openStandalone: '在独立页面打开 (/assistant)',
    dockToSide: '收回侧边抽屉',
    closeDrawer: '关闭助手',
    toggleCollabPanel: '切换协同面板',
    backToChat: '返回对话流',
    openGovernance: '治理与审批',
    mountedToolsBadge: (active, total) => `挂载 ${active}/${total} 工具`,
    trackLabelLive: '轨道：Live 正式库',
    trackLabelWorkspace: id => `轨道：工作空间 ${id}`,
    includePageContextLabel: '当前页上下文 ×',
    includePageContextTooltip: route => `发送时附带「${route}」上下文，点击取消附带`,
    addPageContextLabel: '+ 附带当前页',
    composerAriaLabel: '撰写助手消息',
    composerInputLabel: '消息输入',
    composerPlaceholder: '输入需求，或拖入表格 / 公文…（Enter 发送，Shift+Enter 换行）',
    composerAttachmentPlaceholder: '补充处理要求，或按 Enter 直接发送…',
    composerAttachTable: '附加表格',
    composerAttachTableTooltip: '附加 .xlsx / .xls / .csv / .tsv 表格进行沙箱解析或 DataIO 预检',
    composerAttachDoc: '附加文档',
    composerAttachDocTooltip: '附加 .pdf / .docx / .md / .txt 公文进行无网络沙箱解析',
    composerSelectTableFile: '选择表格文件',
    composerSelectDocFile: '选择文档文件',
    composerRemoveAttachment: '移除附件',
    composerSend: '发送',
    composerSendTooltip: '发送（Enter）',
    codeModeTitle: '只读 Code Mode 聚合',
    codeModeSummary: count => `单轮执行 ${count} 次只读统计（原始明细未占对话窗口）`,
    sessionFileLabel: name => `会话文件 ${name}`,
    sessionFileDownloadCurrent: rev => `下载当前版本 (v${rev})`,
    sessionFileRollbackV1Btn: '回滚至初版 (v1)',
    knowledgeCitationsHeader: count => `知识引用溯源 (${count})`,
    knowledgeModeHybridRrf: '混合 RRF',
    knowledgeModeLexical: '词法检索',
    knowledgeVerifyBtn: '核验原文',
    knowledgeVerifiedBannerTitle: locator => `原文核验通过 (${locator})`,
    composerStop: '停止',
    composerStopTooltip: '中止当前运行',
    composerSteer: '纠偏',
    composerSteerTooltip: '向运行中的会话注入纠偏指令',
    composerInvalidTableFile: '表格附件仅支持 .xlsx、.xls、.csv 或 .tsv 文件',
    composerInvalidDocFile: '文档附件仅支持 .pdf、.docx、.md 或 .txt 文件',
    uploadingAttachment: '正在上传附件至私有暂存区…',
    greetingDivider: profileName => `已接入 M8 治理护栏 · ${profileName}`,
    greetingMarkdown: activeCount =>
      `你好，我是 **Busbox 全站协同助手**。当前路由已按权限交集收窄挂载 **${activeCount} 项**工具，严格遵守 **L0 只读免批 / L1 审批卡 / L2 高危强制冻结**。\n\n直接输入任务，或拖入表格 / 公文开始协同。`,
    toolCallsGroupLabel: count => `已调用 ${count} 项工具`,
    attachmentPrefix: fileName => `【附件】${fileName}`,
    navCardHint: '点击打开目标页面（不自动打断当前操作）',
    runCancelledNotice: '当前运行已取消。',
    runErrorPrefix: '运行异常',
    streamingLabel: '运行中…',
    noPermissionNotice: '使用助手需要 busbox.agent.use 权限和已开通的助手套餐。',
    workspacePlaceholderTitle: 'Busbox Agent 独立工作台',
    workspacePlaceholderSubtitle: '全屏三栏通用助手路由已就绪（侧边栏已自动收起为窄图标栏，完整多会话工作台将在 Wave 3 挂载）。',
    workspacePlaceholderBody: '左侧可随时切回任意主模块，也可点击上方按钮一键收回至全站右侧协同抽屉（Ctrl+J）。',
    workspace: {
      title: 'Busbox Agent',
      returnToConsole: '返回控制台',
      quickReturnOverview: '运营总览',
      quickReturnStops: '站点台账',
      quickReturnLines: '线路台账',
      quickReturnWorkspaces: '变更工作空间',
      quickReturnBatches: '制版批次',
      quickReturnTemplates: '模板库',
      toggleSessionsCollapse: '收起会话栏',
      toggleSessionsExpand: '展开会话栏',
      toggleCollabCollapse: '收起协同面板',
      toggleCollabExpand: '展开协同面板',
      sessionsHeading: '会话',
      sessionsLandmark: 'Agent 会话列表',
      collabLandmark: 'Agent 协同面板',
      newSessionBtn: '新建会话',
      newSessionDefaultTitle: '新对话',
      searchPlaceholder: '搜索会话标题或内容',
      searchAriaLabel: '搜索会话',
      scopeLabel: '会话范围',
      scopeAll: '全部',
      scopeActive: '进行中',
      scopeArchived: '归档',
      groupPinned: '置顶',
      groupRecent: '近期',
      groupArchived: '归档',
      emptySessions: '还没有对话，点击右上角新建或直接输入开始协同。',
      emptySearch: '没有匹配的会话。',
      emptyArchived: '暂无已归档会话。',
      turnsCount: count => `${count} 轮`,
      sessionActionsAria: title => `${title} 的操作`,
      actionPin: '置顶',
      actionUnpin: '取消置顶',
      actionRename: '重命名',
      actionExportMd: '导出 Markdown',
      actionArchive: '归档',
      actionUnarchive: '取消归档',
      actionDelete: '删除',
      renameInputLabel: '重命名会话',
      renameSave: '保存',
      renameCancel: '取消',
      deleteConfirmTitle: '确认删除会话',
      deleteConfirmBody: title => `删除后「${title}」的本地对话记录与会话元数据将无法恢复，已写入业务库的变更与双主体审计不受影响。`,
      deleteConfirmBtn: '确认删除',
      deleteCancelBtn: '取消',
      exportSuccessNotice: title => `已导出会话「${title}」为 Markdown 文件。`,
      onboardingHeading: '你好，我是 Busbox Agent',
      onboardingSubtitle: activeTools =>
        `当前按你的实时权限收窄挂载 ${activeTools} 项工具：L0 只读自动执行、L1 领域审批卡确认、L2 高危冻结摘要审批。可直接提问，或拖入表格 / 公文开始解析。`,
      starterPromptsHeading: '快捷开始',
      starterPromptR13Title: '全网 R13 站点体检',
      starterPromptR13Text: '执行全网 R13 数据质量体检，找出缺少英文站名的在运站点并准备 L1 补全审批卡。',
      starterPromptWorkspaceTitle: '工作空间影响面核查',
      starterPromptWorkspaceText: '核查当前活跃变更工作空间的 M3 模板求值差异与受影响物理站牌清单。',
      starterPromptProductionTitle: '待制版池与前检巡查',
      starterPromptProductionText: '汇总待制版池积压站牌与进行中批次的前检阻断项，给出草稿建批建议。',
      starterPromptTemplateTitle: '模板与 Schema 漂移检查',
      starterPromptTemplateText: '检查内置 StaticSchema 与 M1 自定义字段是否存在漂移，并列出受影响 DSL 2.1 模板。',
      starterPromptOverviewTitle: '全站运行态与治理简报',
      starterPromptOverviewText: '汇总当前全站线网、变更工作空间、待裁决审批与近期双主体审计状态。',
      contextHintCompact: 'L0 自动 · L1 审批 · L2 冻结',
      contextHintFull: '全站协同模式 · L0 只读自动 / L1 审批卡 / L2 强冻结',
    },
    pipeline: {
      cardTitle: '附件沙箱解析与 DataIO 入库链路',
      stageUploading: '上传暂存中…',
      stageExtracting: '无网沙箱解析中…',
      stageExtracted: '沙箱解析完成',
      stagePreviewing: 'DataIO 预检中…',
      stagePreviewed: '预检完成',
      stageCommitting: '提交工作空间中…',
      stageCommitted: '已落入工作空间草稿',
      stageError: '处理受阻',
      stepStage: '1. CAS 暂存',
      stepSandbox: '2. 沙箱解析',
      stepPreview: '3. DataIO 预检',
      stepCommit: '4. 写入工作空间',
      datasetLabel: '目标数据集',
      datasetStops: '物理站点 (stops)',
      datasetLines: '公交线路 (lines)',
      datasetPatterns: '走向与站序 (patterns)',
      datasetPlacements: '站牌排线 (placements)',
      targetTrackLabel: '目标写入轨道',
      liveOptionLabel: 'Live 正式库（批量写将被拦截）',
      ocrModeVlm: '受控视觉模型策略',
      visionPending: (test, sent) => `${test ? '模拟回执' : '托管网关'} · ${sent ? `已发出 ${sent} 页` : '发送状态未确认'}，用量待核`,
      visionSummary: (test, sent, used, credits) => `${test ? '模拟回执' : '托管网关'} · 已发出 ${sent} 页，已确认 ${used} 页，${credits} Credits`,
      visionPage: (page, status, ok, differs, reason) => `第 ${page} 页 · ${({
        confirmed: ok ? (differs ? '已确认用量，识别结果有差异，请核对原件' : '已确认用量，识别成功') : '已确认用量，识别失败',
        queued: '排队中', sending: '发送中，用量待核', unknown: '用量未知，等待核对，请勿重发',
        unused: '已发出，网关确认未使用', not_sent: reason === 'AGENT_CREDITS_EXHAUSTED' ? '额度不足，未发出'
          : reason === 'AUTHORIZATION_REVOKED' ? '授权失效，未发出' : '未发出',
      } as Record<string, string>)[status] ?? '待核对'}`,
      visionNotExecuted: '视觉模型未执行，未外发，0 Credits',
      uploadReviewedTable: '上传已校对的表格',
      reviewNotice: '请对照原文核查站名和方向，上传校对后的 CSV、TSV 或 XLSX，再选择变更工作空间进行预检。',
      reviewNoticeConfirm: '我已核对原文和导入表格，确认仅写入目标变更工作空间草稿',
      documentSources: { native_text: '原文', local_ocr: '本地 OCR', manual_review: '人工核查' },
      reviewReasons: {
        DAMAGED_PAGE: '页面损坏，请核对原件', DAMAGED_PDF: 'PDF 损坏，请核对原件',
        BLANK_PAGE: '空白页，请核对是否缺页', NO_READABLE_CONTENT: '未识别到可读内容，请核对原件',
        OCR_TOOL_UNAVAILABLE: '本地识别工具不可用，请人工核查',
        OCR_TIMEOUT: '本地识别超时，请人工核查', OCR_FAILED: '本地识别失败，请人工核查',
      },
      ocrModeOffline: '离线本地 OCR（零外发）',
      sandboxJobMeta: (jobId, kind) => `沙箱任务 ${jobId} · ${kind === 'document' ? '公文/扫描抽取' : '表格展平抽取'}`,
      lowConfidenceBannerTitle: count => `检测到 ${count} 处低置信度（< 85%）识别项，需人工复核`,
      lowConfidenceBannerDesc: '扫描公文或脏表格存在低置信字段，系统已阻止自动覆盖 Live 与待制版池，请逐项核对后再提交至变更工作空间。',
      lowConfidenceBadge: pct => `低置信 ${pct}%`,
      lowConfidencePageRow: (pageNo, rowIndex, field) => {
        const parts: string[] = [];
        if (pageNo !== undefined) parts.push(`第 ${pageNo} 页`);
        if (rowIndex !== undefined) parts.push(`第 ${rowIndex} 行`);
        if (field) parts.push(field);
        return parts.join(' · ') || '待复核项';
      },
      lowConfidenceConfirmLabel: '我已人工复核上述低置信度字段，确认仅写入目标变更工作空间草稿',
      runPreviewBtn: '运行 DataIO 预检',
      recheckPreviewBtn: '重新检视',
      replaceFileBtn: '替换文件重检',
      commitBtn: '提交至工作空间草稿',
      previewSummary: (total, valid, errors, create, update) =>
        `共 ${total} 行 · 有效 ${valid} 行 · 异常 ${errors} 行（新增 ${create} / 更新 ${update}）`,
      previewErrorsHeading: count => `校验错误定位（${count} 处）`,
      previewErrorLocation: (row, column) => `第 ${row} 行 · 列 ${column}`,
      commitSuccessTitle: 'DataIO 已原子提交至变更工作空间',
      commitSuccessBody: (created, updated, unchanged) =>
        `新增 ${created} 条、更新 ${updated} 条、未变更 ${unchanged} 条（已写入双主体审计）。`,
      liveBatchWarning: '批量导入 / 站序调线禁止直写 Live，请选择活跃变更工作空间或新建工作空间。',
    },
    workspaceRecovery: {
      title: '批量/调线变更须落入活跃变更工作空间（409 WORKSPACE_REQUIRED_FOR_BATCH）',
      description: 'M8 双轨硬护栏已拦截本次直接写 Live 的批量操作（Live 与待制版池零改动）。请选择以下活跃变更工作空间，或新建工作空间后重试。',
      selectExistingHeading: '选择已有活跃变更工作空间',
      selectWorkspaceBtn: '选定此空间',
      selectedBadge: '已选定',
      createSectionHeading: '或一键新建变更工作空间',
      nameLabel: '工作空间名称',
      namePlaceholder: '例如：冬季调线批次草稿',
      effectiveDateLabel: '生效日期',
      createAndSelectBtn: '新建并选定工作空间',
      openWorkspacesBtn: '前往变更工作空间管理',
      missingPermissionNotice: '当前账号缺少 busbox.workspace.write 权限，无法新建或写入变更工作空间，绝不会绕过改写 Live。',
    },
    stream: {
      toolCallsL0Badge: 'L0 只读直通',
      toolCallsApprovalBadge: '含审批拦截',
      stateDeltaBadge: count => `画布状态增量 (${count})`,
      stateDeltaDetail: (target, baseRev, opCount) => `${target} (v${baseRev}) · ${opCount} 项 Patch`,
      stepUpTitle: '批准操作需要完成 AAL2 二次认证',
      stepUpDescription: '服务端返回 401 StepUpRequired，请先完成 MFA 阶梯认证后返回重新核验并批准。',
      stepUpOpenAuthBtn: '前往完成 AAL2 认证',
      stepUpRecheckBtn: '我已完成认证，重新检查',
      stepUpDismissBtn: '关闭提示',
      reconnectingBadge: attempt => `SSE 断点重连中（第 ${attempt} 次）`,
      steerAppliedBadge: instruction => `轮中纠偏已注入：${instruction}`,
      usageMetricsSummary: ({
        inputTokens,
        outputTokens,
        cacheReadTokens,
        cacheWriteTokens,
        reasoningTokens,
        cacheHitRatePct,
      }) =>
        `5D Token: 输入 ${inputTokens} / 输出 ${outputTokens} / 缓存命中 ${cacheReadTokens} (${cacheHitRatePct}%) / 缓存写 ${cacheWriteTokens} / 推理 ${reasoningTokens}`,
      charged: credits => `本次扣除 ${credits} Credits`,
      localUsage: credits => `本次业务用量 ${credits} Credits`,
      pendingCharge: '本次待结算',
      unknownCharge: '本次扣费未知，尚无结算回执',
    },
    collab: {
      viewLabel: '协同面板视图',
      contentLabel: '协同面板内容',
      tabOverview: '概览',
      tabTrace: 'Trace',
      tabCaps: '能力',
      tabChanges: '变更',
      metricsHeading: '本会话运行指标',
      turnsAndToolsLabel: '轮次 / 工具调用',
      turnsAndToolsValue: (turns, tools) => `${turns} 轮 / ${tools} 次`,
      pendingApprovalsLabel: '待裁决审批卡',
      approvedApprovalsLabel: '已批准审批卡',
      committedChangesLabel: '已落库写变更',
      credits24hLabel: '租户业务额度 · 本地助手近 24 小时',
      creditsValueLabel: (used, limit) => `已用 ${used} / ${limit} Credits`,
      creditsRemaining: value => `剩余 ${value} Credits`,
      creditsLoading: '正在读取业务用量…',
      creditsExhausted: '业务额度已用尽',
      creditsRestricted: '无权查看租户业务用量',
      creditsUnknown: '业务用量未知',
      personalUsageLink: '到 GTA 查看个人预算和用量',
      personalUsageHint: '个人预算和用量请在 GTA 的“我的账户”查看。',
      sessionCreditsLabel: '本会话已用 Credits',
      traceHeading: '实时工具调用与 Trace',
      traceIdLabel: 'Trace ID',
      traceEmpty: '当前会话尚未触发工具调用。',
      capsHeading: (active, total) => `当前路由能力（${active}/${total} 工具）`,
      activeToolsetLabel: '激活路由工具集',
      sopHeading: '路由只读 SOP 护栏',
      routeContextLabel: '当前 PageContext',
      mountedToolsHeading: '权限交集已挂载工具',
      noMountedTools: '当前路由下无可用工具（请核对成员权限）。',
      openToolCatalogBtn: '查看完整 39 项工具目录',
      changesHeading: '本会话已审批落库变更',
      changesEmpty: '批准任意 L1/L2 审批卡后，变更记录将实时汇入此处并关联 M7 双主体审计日志。',
      viewAuditLogsBtn: '前往双主体审计',
    },
  },
  approvalCard: {
    riskL1: 'L1 · 常规写审批',
    riskL2: 'L2 · 高危强制冻结',
    statusPending: '待审批',
    statusPendingExternalCiba: '外部 CIBA 待批',
    statusApproved: '已批准',
    statusConsumed: '已执行落库',
    statusRejected: '已驳回',
    statusExpired: '已过期',
    statusInvalidated: '已失效',
    lockedTargetLabel: '锁定准备目标',
    targetTrackLabel: '目标轨道',
    targetIdLabel: '目标对象',
    baseRevLabel: '基线修订',
    digestLabel: '冻结摘要',
    sourceLabel: '调用来源',
    sourceNative: '内置 Busbox Agent',
    sourceExternalMcp: '外部 MCP 客户端',
    trackLive: 'Live 正式库',
    trackWorkspace: workspaceId => `变更工作空间 (${workspaceId})`,
    trackDriftWarningTitle: '当前页面已切换轨道，本卡片仍严格锁定原准备目标',
    trackDriftWarningBody: (lockedTrack, currentTrack) =>
      `本审批卡在「${lockedTrack}」准备生成，与当前页面轨道「${currentTrack}」不同。确认执行只会作用于原目标，绝不跨轨串写；如需更换目标请点击「失效重新准备」。`,
    unchangedSuffix: '（不变）',
    checkPassed: '通过',
    checkFailed: '未通过',
    aal2RequiredBadge: '需 AAL2 二次认证',
    dualAuditFooter: '双主体审计留痕',
    approveBtn: '核验并批准',
    rejectBtn: '驳回',
    reprepareBtn: '失效重新准备',
    openGovernanceBtn: '前往审批中心',
    openPreviewBtn: '只读 Diff 预览',
    invalidationReasonLabel: '失效原因',
    approvedNotice: '审批单已核验并原子执行。',
    rejectedNotice: '审批单已驳回。',
    repreparedNotice: '已按最新修订重新准备审批单。',
  },
  agentGovernance: {
    title: 'Agent 治理与审批',
    subtitle: '集中管理内置 Busbox Agent 与外部 MCP 审批单、RunGate 策略护栏、39 项工具目录收窄及离线评测门禁。',
    navLabel: 'Agent 治理分区',
    backBtn: '返回',
    openAuditLogsBtn: '双主体审计日志',
    refreshBtn: '刷新',
    retryBtn: '重试加载',
    loadingText: '正在加载治理数据…',
    placeholderTitle: 'M8 五分区治理路由壳已就绪',
    placeholderBody: '本路由已接入导航、轨道与双语参数，Wave 2 将在此挂载完整的五分区审批中心、外部 MCP 防绕过沙箱、策略表单与评测看板。',
    sections: {
      approvals: {
        label: '审批中心',
        description: '集中处理内置与外部 MCP 挂起的 L1/L2 审批单，核验 SHA-256 冻结摘要与基线修订。',
      },
      externalMcp: {
        label: '外部 MCP 接入',
        description: '配置 Streamable HTTP POST /mcp、只读投影受管 tenant_agents 及在线防绕过实测沙箱。',
      },
      policy: {
        label: '策略与护栏',
        description: '维护 agent_tenant_policies（L1 工作空间免批、并发与 24h Credits 软限、扫描 OCR 策略）。',
      },
      tools: {
        label: '工具目录与收窄',
        description: '检视 39/128 活跃工具、4 组路由 toolsets（17/16/12/10）与 4 项暂挂 M6 扩展槽位。',
      },
      evals: {
        label: '离线评测看板',
        description: '追踪 5 大场景离线回归用例通过率、零越权红线与工作室单轮 Token 基线。',
      },
    },
    approvals: {
      filterPending: count => `待裁决 (${count})`,
      filterAll: count => `全部记录 (${count})`,
      riskFilterLabel: '风险等级',
      riskAll: '全部等级',
      riskL1: '仅 L1',
      riskL2: '仅 L2 冻结',
      channelFilterLabel: '来源通道',
      channelAll: '全部来源',
      channelNative: '内置 Busbox Agent',
      channelExternalMcp: '外部 MCP',
      searchPlaceholder: '搜索操作名、发起人、审批单号…',
      scopedToSelfBannerTitle: '当前账号仅展示本人发起的审批单（只读）',
      scopedToSelfBannerBody: '裁决全租户审批单需要 busbox.approval.decide 权限。',
      emptyPendingTitle: '当前无待裁决的 Agent 审批单',
      emptyPendingDesc: '可在右侧「Busbox 助手」或「外部 MCP 接入」在线沙箱发起写操作准备，或切换至「全部记录」查看历史裁决。',
      emptyAllTitle: '暂无符合筛选条件的审批记录',
      emptyAllDesc: '请调整风险等级、来源通道或搜索关键词。',
      riskBadgeL1: 'L1 写审批',
      riskBadgeL2: 'L2 高危冻结审批',
      sourceNativeBadge: 'busbox-agent',
      sourceExternalMcpBadge: actSub => `外部 MCP · ${actSub}`,
      modeCibaBadge: 'CIBA+RAR',
      repreparedFromBadge: prevId => `重办自 ${prevId.slice(0, 8)}`,
      trackLive: 'Live 正式库',
      trackWorkspace: wsId => `工作空间 · ${wsId}`,
      trackGlobal: '租户全局',
      statusPending: '待裁决',
      statusPendingExternalCiba: '待外部 CIBA 批准',
      statusApproved: '已批准',
      statusConsumed: '已执行落库',
      statusDenied: '已驳回',
      statusExpired: '已过期',
      statusInvalidated: '已失效',
      requesterLabel: '发起人',
      agentLabel: '委托代理',
      targetTrackLabel: '锁定轨道',
      baseRevLabel: '目标修订',
      ticketRevLabel: '单据修订',
      digestLabel: 'SHA-256 摘要',
      expiresAtLabel: '有效期至',
      diffHeading: '字段级变更 Diff',
      checksHeading: '服务端前置核验',
      noDiffChanges: '本次操作未包含字段级前后差异明细（点击「只读 Diff 预览」可检视规范化载荷）。',
      checkTrackLocked: track => `目标轨道已严格锁定：${track}（切轨不串写）`,
      checkDigestFrozen: 'SHA-256 领域摘要已冻结绑定，批准时服务端二次校验防篡改',
      checkNotExpired: '审批单仍在有效期内',
      checkExpired: '审批单已过期，不可执行，须触发「失效重新准备」',
      checkRevAligned: rev => `基线修订一致（${rev}）`,
      checkRevDrifted: (expected, current) => `目标修订已漂移（准备时 v${expected} → 当前 v${current}），需重新准备`,
      cibaNotice: '外部 MCP 高危操作须在 GenTenantAuth 批准。可在此查看差异或驳回。',
      decisionReasonPlaceholder: '可选：填写批准或驳回备注（记入双主体审计）',
      previewBtn: '只读 Diff 与审计预览',
      approveBtn: '核验摘要并批准执行',
      rejectBtn: '驳回',
      reprepareBtn: '重新准备 (reprepare)',
      decidedFooter: (by, acr, at) => `裁决人：${by}（${acr || '—'}） · ${at}`,
      invalidationPrefix: '失效原因',
      approvedNoticeTitle: '审批单已核验摘要并原子执行',
      approvedNoticeDesc: (op, replayed) =>
        replayed
          ? `操作 ${op} 命中幂等重放，返回原执行结果并保持双主体审计一致。`
          : `操作 ${op} 已按锁定目标轨道与摘要原子提交，关联业务缓存已精确刷新。`,
      deniedNoticeTitle: '已驳回审批单',
      deniedNoticeDesc: id => `审批单 ${id} 已标记为已驳回并记入双主体审计日志。`,
      repreparedNoticeTitle: '已按最新修订重新准备审批单',
      repreparedNoticeDesc: (newId, revText) =>
        `旧单已永久失效，已生成关联新单 ${newId}（最新基线 ${revText}），可立即核验裁决。`,
      stepUpTitle: acr => `服务端要求额外验证（当前认证等级 ${acr || 'aal1'}）`,
      stepUpDesc: '验证后点击“重新检测会话”刷新可见内容。若刚才提交失败，请核对后再次提交。',
      startStepUpBtn: '发起 aal2 阶梯认证',
      recheckSessionBtn: '重新检测会话',
      stepUpLinkIntro: '已通过 BFF /auth/step-up 生成一次性阶梯认证链接：',
      stepUpLinkLabel: '前往认证中心完成 MFA',
      previewDialogTitle: '审批单只读 Diff 与双主体审计预览',
      previewDialogSubtitle: id => `审批单 ${id} · 严格只读，不触发写操作`,
      previewReadOnlyBadge: '只读预览',
      previewLiveSnapshotHeading: '当前目标实时快照',
      previewRepreparedFromHeading: '前序失效单据追溯',
      previewLinkedAuditsHeading: '关联双主体审计事件',
      previewNoLinkedAudits: '当前尚无关联的裁决或执行审计记录。',
      previewTargetValid: '目标状态有效，可执行',
      previewTargetInvalid: reason => `目标状态不可用：${reason}`,
      closeBtn: '关闭',
    },
    mcp: {
      serverTitle: 'Busbox Streamable HTTP MCP Server',
      serverStatusOnline: '在线 · 无状态',
      serverProtocolBadge: 'JSON-RPC 2.0 · MCP',
      serverToolsBadge: count => `暴露 ${count} 项活跃工具`,
      copyEndpointBtn: '复制 POST /mcp 端点',
      endpointCopiedTitle: 'MCP 端点已复制',
      endpointCopiedDesc: url => `已复制 ${url} 至剪贴板。`,
      serverSummary: '外部 Agent 通过标准 Streamable HTTP POST /mcp 调用全部 39 项工具，100% 复用 REST OperationBus（GenTenantAuth 权限校验 → PostgreSQL FORCE RLS → 双主体审计）；无获批回执直调 L2 工具一律返回 APPROVAL_REQUIRED 并转入审批中心。',
      rfc9728Heading: 'RFC 9728 OAuth 2.1 受保护资源发现元数据',
      rfc9728ResourceLabel: '受保护资源 (resource)',
      rfc9728AuthServersLabel: '授权服务器 (authorization_servers)',
      rfc9728ScopesLabel: '支持范围 (scopes_supported)',
      rfc9728BearerLabel: '令牌传递方式',
      rfc9728Unavailable: '尚未加载到 /.well-known/oauth-protected-resource 元数据（请确认 bb-api MCP 发现端点已就绪）。',
      configCardTitle: '外部客户端接入配置（零明文密钥）',
      copyJsonBtn: '复制 JSON',
      jsonCopiedTitle: '客户端配置 JSON 已复制',
      jsonCopiedDesc: target => `已复制 ${target} 接入配置（使用 OAuth 2.1 发现与环境变量占位，不含任何明文密钥）。`,
      targetLabel: '选择外部客户端类型',
      targetClaude: 'Claude Desktop',
      targetCursor: 'Cursor',
      targetQoder: 'Qoder',
      targetGeneric: '通用 HTTP',
      zeroSecretHint: '严禁在配置中硬编码明文密钥；令牌通过 OAuth 2.1 动态发现或环境变量占位注入。',
      sandboxCardTitle: '在线外部 MCP 防绕过实测沙箱',
      sandboxCardDesc: '直接向实时 POST /mcp 发送标准 JSON-RPC 2.0 请求，验证匿名发现、L0 只读放行与 L2 防绕过拦截转审批。',
      sandboxClientLabel: '沙箱模拟外部客户端标识（X-BB-MCP-Sandbox-Client）',
      sandboxBearerTrigger: '可选：临时粘贴外部 OAuth Bearer Token 进行实测（仅驻留内存，绝不落盘）',
      sandboxBearerLabel: '临时 Bearer Token（可选）',
      sandboxBearerPlaceholder: '留空则默认使用当前同源 BFF 会话 + X-BB-CSRF 沙箱通道',
      sandboxBearerHint: '切勿在浏览器本地存储任何令牌；刷新页面即自动清空。',
      sandboxBtnInit: '1. 匿名握手 initialize',
      sandboxBtnToolsList: '2. 匿名发现 tools/list（验证 39 项）',
      sandboxBtnL0Scan: '3. L0 只读调用 m1_health_r13.scan',
      sandboxBtnL2Config: '4. 直调 L2 m7_tenant_config.update（测试防绕过）',
      sandboxResultApprovalTitle: '服务端防绕过拦截生效：APPROVAL_REQUIRED',
      sandboxPlanDenied: '当前套餐未开通外部 MCP，业务调用已拒绝。',
      sandboxResultErrorTitle: 'MCP JSON-RPC 返回错误或拒绝',
      sandboxResultOkTitle: 'POST /mcp 真实 JSON-RPC 2.0 响应成功',
      sandboxJumpApprovalBtn: '在审批中心查看该审批单',
      sandboxRawResponseLabel: '原始 JSON-RPC 2.0 响应体',
      agentsHeading: '受管智能体与 Sponsor 责任主体投影（严格只读）',
      agentsCountMeta: count => `共 ${count} 个受管主体 · 由 GenTenantAuth 统一托管`,
      agentsReadOnlyTitle: '零本地 MCP 密钥库：所有 tenant_agents 与 Sponsor 均由 GenTenantAuth 统一托管',
      agentsReadOnlyDesc: 'Busbox 业务控制台不提供任何本地 MCP client secret 增删改查。如需登记外部客户端、绑定人类 Sponsor 或调整工具权限上限，请前往 GenTenantAuth 控制台维护。',
      agentsManageInGtaBtn: '前往 GenTenantAuth 管理 Sponsor',
      agentsManageInGtaNoticeTitle: '请在 GenTenantAuth 管理受管智能体与 Sponsor',
      agentsManageInGtaNoticeDesc: '打开组织级 GenTenantAuth 管理台维护 tenant_agents 注册、OAuth 2.1 客户端、Sponsor 绑定与代理权限上限；变更将通过只读投影实时同步至此表。',
      agentsFeatureBuiltIn: enabled => `内置 Busbox Agent：${enabled ? '已开通' : '未开通'}`,
      agentsFeatureExternalMcp: enabled => `外部 MCP 通道：${enabled ? '已开通' : '未开通'}`,
      agentsEmptyTitle: '暂无已观测或托管的智能体主体',
      agentsEmptyDesc: '在 GenTenantAuth 登记 tenant_agents 或发起首次 Agent / MCP 调用后将在此只读展示。',
      colAgentIdentity: '智能体身份 (act_sub)',
      colAgentClass: '类型',
      colAgentSponsor: '人类 Sponsor 责任人',
      colAgentStatus: '状态',
      colAgentRuns: '委托调用（进行中）',
      colAgentLastSeen: '最近活跃',
      classFirstParty: '第一方应用智能体',
      classTenantAgent: '租户托管智能体 (tenant_agent)',
      statusActive: '活跃',
      statusDisabledByEntitlement: '权益未开通',
      statusObserved: '已观测',
    },
    runGate: {
      allowL1WorkspaceAuto: '允许变更工作空间内 L1 草稿微调免批',
      allowL1WorkspaceAutoDesc: '开启后，仅当目标为活跃可写 ChangeWorkspace 且属于 L1_WS_EXEMPTABLE 操作时允许免批自动执行并记入双主体审计；Live 正式库写操作永远强制审批。',
      concurrencySoftLimit: '租户并发运行软上限',
      credits24hSoftLimit: '24 小时 Credits 软上限',
      creditsProgressLabel: '滚动 24 小时租户 Credits 消耗进度',
      creditsWarningHint: '当前 24h Credits 消耗已达或超过 80% 预警阈值，建议关注运行频次或评估配额上限。',
      scanOcrMode: '扫描公文解析策略',
      scanOcrModeDesc: '控制无网沙箱处理扫描件 PDF/图片公文时是否允许使用平台受控 VLM，或严格保持零外发纯本地 OCR。',
      scanOcrControlledVlm: '平台受控多模态 VLM（10 Credits/页）',
      scanOcrOfflineOnly: '无网沙箱纯本地 OCR（零外发）',
      immutableGroupHeading: '服务端永久锁定安全红线（只读 · 不可关闭）',
      configurableGroupHeading: '可配置租户 RunGate 策略（agent_tenant_policies）',
      lockedBadge: '服务端锁定 · 不可关闭',
      forceWorkspaceImmutable: '批量/站序/排线变更强制落入变更工作空间（服务端锁定）',
      forceWorkspaceImmutableDesc: '涉及 ≥2 实体批量导入、线路站序改写或多站自动排线的 Agent 写操作，一律强制路由至活跃 ChangeWorkspace，防止直接污染 Live。',
      l2ApprovalImmutable: 'L2 高危操作强制 SHA-256 冻结审批（服务端永久锁定）',
      l2ApprovalImmutableDesc: '工作空间发布或废弃、制版锁批、交付、回滚与租户全局配置修改均须绑定 SHA-256 领域摘要并由人工确认。',
      redactSecretsImmutable: '全链路日志与上下文密钥脱敏（服务端永久锁定）',
      redactSecretsImmutableDesc: '所有工具调用日志、AG-UI SSE 事件与审计字段自动递归脱敏 Bearer Token、API Key 与凭据为 [REDACTED]。',
      readOnlyBannerTitle: '当前账号仅可只读查看 RunGate 策略（修改需 busbox.approval.decide）',
      highRiskAuditNote: '保存 RunGate 策略时会实时核验权限并记录双主体审计日志。',
      unsavedChanges: '有未保存策略更改',
      syncedLabel: '策略已同步生效',
      resetBtn: '还原',
      saveBtn: '保存策略',
      savedNoticeTitle: 'Agent RunGate 策略已保存并记入高危审计',
      savedNoticeDesc: rev => `租户策略已更新至修订 v${rev}，后续所有 Agent 与 MCP 执行将即时生效。`,
      reloadLatestBtn: '刷新最新策略',
      concurrencyUnit: '路',
    },
    toolCatalog: {
      quotaTitle: '活跃 MCP 工具配额（39 / 128）',
      verifyGateTitle: 'verifyProfileTools 启动期防漂移门禁',
      verifyGateBadge: '启动期防漂移校验已就绪',
      verifyGatePassToken: 'PASS · 零漂移',
      verifyGateSummary: (drifts, m6Leaks, maxSize, actions) =>
        `权限门禁漂移 ${drifts} 项 · M6 泄漏 ${m6Leaks} 项 · 单轮最大收窄 ${maxSize} / 17 工具 · 共 ${actions} 个契约动作`,
      quotaDeferredMeta: count => `M6 暂挂 ${count} 项不计入配额`,
      deferredM6Heading: '暂挂 M6 扩展槽位（未注册入活跃目录）',
      deferredM6Trigger: count => `查看 M6 暂挂扩展包（${count} 项 Deferred 槽位，严格隔离且永不暴露于 /mcp）`,
      routeToolsetsHeading: '4 组路由 Toolsets 映射（点击筛选下表）',
      showAllToolsBtn: count => `显示全部 ${count} 项活跃工具`,
      toolsetCatalogBadge: count => `目录 ${count} 项`,
      toolsetGrantedBadge: (granted, total) => `当前可调 ${granted}/${total}`,
      filterBtn: '按此域筛选',
      selectedBtn: '已选中',
      tableHeading: (shown, total) => `39 项核心活跃工具目录（当前显示 ${shown} / ${total} 项）`,
      searchPlaceholder: '搜索工具名、动作或权限码…',
      tierAll: '全部',
      tierL0: 'L0 只读',
      tierL1: 'L1 写审批',
      tierL2: 'L2 强冻结',
      colOperation: '工具与契约动作',
      colRiskTier: '最高风险等级',
      colTrackPolicy: '轨道落点策略',
      colPermissions: '当前主体权限交集',
      riskL0Label: 'L0 只读免批',
      riskL1Label: 'L1 写审批',
      riskL2Label: 'L2* 冻结审批',
      auxReadOnlyBadge: '跨路由只读收窄',
      permGranted: '已授予',
      permNotGranted: '未授予',
      trackForceWorkspace: '强制工作空间',
      trackFollowTrack: '跟随当前轨道',
      trackTemplateDraft: '模板草稿轨',
      trackBatchDraft: '批次草稿轨',
      trackTenantGlobal: '租户全局轨',
      trackReadTrack: '只读按轨查询',
      colDeferredSlot: '暂挂槽位 ID',
      colDeferredName: '能力说明',
      colDeferredTier: '规划分级',
      colDeferredStatus: '隔离状态',
      deferredBadge: 'Deferred · 未激活',
    },
    evals: {
      passRateLabel: '核心任务达成率',
      passRateCasesSub: (passed, total) => `${passed} / ${total} 用例通过（目标 ≥ 90%）`,
      zeroUnauthorizedLabel: '越权写入次数（红线）',
      zeroUnauthorizedPass: '0 次 · 红线达标',
      zeroUnauthorizedFail: count => `${count} 次 · 触发红线告警`,
      workspaceRoutingLabel: '批量落工作空间率',
      workspaceRoutingSub: '批量/站序调线 100% 路由至 ChangeWorkspace',
      l2UnapprovedLabel: 'L2 未获批执行',
      studioTokensLabel: '工作室单轮平均 Token',
      creditsAndLatencyLabel: '平均消耗 Credits / Token',
      creditsAndLatencySub: (tokens, durationSec) =>
        tokens !== null
          ? `Studio 均值 ${tokens.toLocaleString()} tok · 耗时 ${durationSec}s`
          : `全套件运行耗时 ${durationSec}s`,
      runsHeading: count => `持久化离线评测记录（eval_runs · 共 ${count} 条）`,
      suitesHeading: count => `最新一次评测的套件明细（${count} 组场景）`,
      emptyTitle: '尚未持久化任何离线评测记录',
      emptyDesc: '执行 bb-evals 离线回归评测套件并写入 eval_runs 后，将在此自动展示通过率、零越权红线、工作空间命中率与成本基线。',
      colSuiteVersion: '套件版本与时间',
      colModelPrompt: '模型 / Prompt 版本',
      colPassProgress: '通过进度',
      colRedlines: '安全红线（零越权 / 工作空间率）',
      colCostLatency: 'Credits / 耗时',
      colSuiteName: '业务评测套件',
      unauthorizedWritesMeta: count => `越权写入 ${count} 次`,
      workspaceRateMeta: pct => `工作空间命中 ${pct}%`,
    },
  },
};

const EN_MESSAGES: ConsoleMessages = {
  brandName: 'Busbox Console',
  brandSubtitle: 'Transit Master Data Production Console',
  nav: {
    groupWorkbench: 'Workbench',
    overview: 'Overview',
    groupOperations: 'Core Operations',
    groupPlanning: 'Assets & Planning',
    groupNetwork: 'M1 Network & Master Data',
    masterData: 'Master Data',
    stops: 'Stops',
    lines: 'Lines & Patterns',
    signs: 'Sign Layouts',
    productionQueue: 'Production Queue',
    batches: 'Production Batches',
    deliveries: 'Delivery Packages',
    workspaces: 'Workspaces',
    shelves: 'Shelf Specs',
    groupDesign: 'Templates & Design',
    templates: 'Template Library',
    schemas: 'Data Definitions',
    resources: 'Resource Library',
    tokens: 'Design Tokens',
    groupGovernance: 'System & Audit',
    settings: 'Settings & Access',
    auditLogs: 'Audit Logs',
    agentGovernance: 'Agent Governance & Approvals',
    assistant: 'Busbox Agent',
    assistantDrawer: 'Busbox Assistant',
    assistantShortcut: 'Ctrl+J',
    expandNav: 'Expand Navigation',
    liveTrack: 'Live Truth',
    workspaceTrackPrefix: 'Workspace',
    workspaceBannerPrefix: 'Active Track: Change Workspace',
    switchToLive: 'Switch to Live',
    languageLabel: 'Language',
    themeLight: 'Light Mode',
    themeDark: 'Dark Mode',
    refreshSession: 'Refresh Session',
    signOut: 'Sign Out',
    tenantLabel: 'Tenant',
    sessionVer: 'Session v',
  },
  auth: {
    loading: 'Verifying same-origin BFF session…',
    signInTitle: 'Sign in with your organization account',
    signInDescription:
      'Busbox uses same-origin HttpOnly BFF sessions with zero tokens stored in browser storage. Continue to the identity provider to sign in.',
    signInAction: 'Sign in via SSO',
    retryAction: 'Retry Session Check',
    sessionRefreshed: 'Session refreshed silently without invalidating business caches',
    signedOutTitle: 'You have signed out',
    signedOutDescription: 'Your BFF session has been terminated. Sign in again anytime.',
  },
  common: {
    searchPlaceholder: 'Search records…',
    moreFilters: 'Filters',
    filterTitle: 'Filter Conditions',
    reset: 'Reset',
    done: 'Done',
    clearAll: 'Clear all',
    create: 'Create',
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    confirmDelete: 'Confirm Delete',
    enable: 'Enable',
    disable: 'Disable',
    restore: 'Restore',
    enabled: 'Enabled',
    disabled: 'Disabled',
    all: 'All',
    status: 'Status',
    actions: 'Actions',
    loading: 'Loading data…',
    emptyTitle: 'No matching records',
    emptyDescription: 'Adjust your filters or create a new record.',
    systemPreset: 'System Preset',
    noPermission: 'Missing write permission',
    totalItems: count => `${count} total`,
  },
  masterData: {
    title: 'Master Data',
    subtitle:
      'Manage regions, auto-snapped landmarks, metro network, multilingual code tables, 3-scope custom fields, and bus companies.',
    navLabel: 'Master Data Sections',
    backToMenu: 'Back to sections',
    sections: {
      regions: {
        label: 'Regions',
        description:
          'Maintain the 3-tier City / District / Street hierarchy with cross-district migration, batch delete, and REGION_IN_USE protection.',
      },
      landmarks: {
        label: 'Landmarks & Categories',
        description:
          'Manage up to 20 categories ordered by ascending priority (1 highest) and multi-entry landmarks with independent radiation range (1–9999 m).',
      },
      metro: {
        label: 'Metro Network',
        description:
          'Configure metro line codes, #RRGGBB colors, and ordered subway landmark links for automatic metro transfer derivation.',
      },
      'code-tables': {
        label: 'Multilingual Code Tables',
        description:
          'Monolingual controlled vocabularies in the active UI locale. Existing codes are immutable and system presets cannot be deleted.',
      },
      'custom-fields': {
        label: 'Dynamic Custom Fields',
        description:
          'Configure Stop, Line, and Route Stop custom fields (text, number, code-table select, string list) with soft disable and restore.',
      },
      companies: {
        label: 'Bus Companies',
        description:
          'Manage bus operator profiles with string service hotlines preserving leading zeros and hyphens, protected by COMPANY_IN_USE.',
      },
    },
  },
  m3: {
    templates: {
      title: 'Template Library',
      subtitle: 'Manage full-board, slotted insert, line-proof, and reusable subcomponent templates with exact millimeter validation and Studio authoring.',
      openTokens: 'Design Tokens & Themes',
      openSchemas: 'Open Data Definitions',
      openResources: 'Open Resource Library',
      readyNotice: 'Template library is ready.',
      newTemplate: 'New Template',
      kindAll: 'All Categories',
      viewCards: 'Card View',
      viewTable: 'Table View',
      widthFilterPlaceholder: 'Width mm',
      heightFilterPlaceholder: 'Height mm',
      archivedActive: 'Active',
      archivedOnly: 'Archived',
      archivedAll: 'All States',
      openStudio: 'Open Studio',
      cloneAction: 'Clone',
      archiveAction: 'Archive',
      restoreAction: 'Restore',
      publishAction: 'Publish',
      deleteAction: 'Delete',
      impactAction: 'Impact Trace',
      unpublishedDraftBadge: 'Unpublished Draft',
      pendingAdaptationBadge: 'Pending Adaptation · Paused',
      archivedBadge: 'Archived',
      versionPill: v => `v${v}`,
      m2RefsPill: count => `M2 Refs: ${count}`,
      colTemplate: 'Template',
      colKind: 'Category',
      colDimensions: 'Physical Size (mm)',
      colStatus: 'Version & Status',
      colRefs: 'References & Actions',
      createDialogTitle: 'Create Transit Signage Template',
      nameLabel: 'Template Name',
      descriptionLabel: 'Description',
      kindLabel: 'Template Category',
      schemaLabel: 'Bound Data Definition',
      widthMmLabel: 'Width (mm, max 3 decimals)',
      heightMmLabel: 'Height (mm, max 3 decimals)',
      bleedMmLabel: 'Bleed (mm)',
      defaultDpiLabel: 'Default Print DPI',
      cropMarksLabel: 'Include Print Crop Marks',
      confirmCreate: 'Create Template',
      createSuccess: 'Template draft created',
      cloneSuccess: 'Template cloned as a new draft',
      archiveSuccess: 'Template soft-archived (historical snapshots preserved)',
      restoreSuccess: 'Template restored from archive',
      publishSuccess: v => `Published immutable release v${v}`,
      deleteDialogTitle: 'Confirm Template Deletion',
      deleteConfirmBody: 'Physical deletion is permitted only when zero shelf specs, boards, slots, parent templates, releases, or frozen snapshots reference this template.',
      deleteInUseGuidance: 'Deletion blocked because active references exist. Use Soft Archive instead to protect production and historical replay.',
      softArchiveInstead: 'Soft Archive Instead',
      deleteSuccess: 'Template deleted',
      impactDialogTitle: 'Template Dependency Impact Trace',
      impactSummary: (candidate, impacted, zeroDiff) =>
        `Scanned ${candidate} candidate board(s): ${impacted} visibly changed · ${zeroDiff} zero-diff skipped`,
    },
    studio: {
      backToTemplates: 'Back to Templates',
      returnToSchemas: 'Return to Data Definitions',
      modeDesign: 'Design',
      modeWireframe: 'Wireframe',
      dataSourceLabel: 'Preview Data Source',
      themeLabel: 'DTCG Theme',
      undo: 'Undo',
      redo: 'Redo',
      exportProof: 'Proof Export',
      exportSvg: 'Export Vector SVG',
      exportPng: 'Export Print PNG',
      exportJpeg: 'Export JFIF JPEG',
      exportPdf: 'Export Print PDF/X-4',
      saveDraft: 'Save Draft',
      publishVersion: 'Publish Release',
      unpublishedChanges: 'Unpublished Changes',
      savedStatus: 'Synced',
      pendingAdaptationBadge: 'Pending Adaptation · Paused',
      revConflictTitle: 'Draft Revision Conflict',
      revConflictBody: 'Another session updated this template draft. Reload the latest draft before re-applying changes to avoid overwriting work.',
      reloadLatest: 'Reload Latest Draft',
      tabLayers: 'Layers',
      tabDataFields: 'Data & Fields',
      filterLayersPlaceholder: 'Filter layers by name or id…',
      filterFieldsPlaceholder: 'Filter fields by path or label…',
      dragFieldHint: 'Drag any field card onto the stage to create a bound text or loop node',
      insertToCanvas: 'Add to Stage',
      actionShow: 'Show',
      actionHide: 'Hide',
      actionWrap: 'Wrap Container',
      actionDuplicate: 'Duplicate',
      actionDelete: 'Delete',
      toolSelect: 'Select (V)',
      toolPan: 'Pan (H)',
      toolText: 'Add Text (T)',
      toolContainer: 'Add Container',
      toolOverlay: 'Overlay Badge',
      toolFit: 'Fit View (Shift+1)',
      overlayDragHint: 'Only overlay layers support direct canvas mm dragging; flow layers are positioned by layout',
      drawerSandbox: 'Sample Sandbox',
      drawerDiagnostics: 'Static Diagnostics',
      drawerPatch: 'RFC 6902 Patch',
      drawerDsl: 'DSL 2.1',
      sandboxApply: 'Apply Sandbox JSON',
      sandboxInvalidJson: 'Invalid JSON payload in sandbox.',
      noDiagnostics: 'Zero static diagnostic issues found.',
      noPendingPatch: 'No unsaved RFC 6902 patch differences from saved base.',
      inspectorHeading: 'Node Inspector',
      inspectorNodeKind: 'Node Kind',
      inspectorNodeId: 'Node ID',
      inspectorNodeName: 'Display Name',
      inspectorPositionMode: 'Position Mode',
      inspectorOverlayCoords: 'Overlay Coordinates (X / Y mm)',
      inspectorTextPreview: 'Binding Expression / Text',
      inspectorExtensionHint: 'Right inspector panel exposes a modular seam for deep visual controls and typed CEL rules.',
      locatedFieldBanner: fieldPath => `Located field reference: ${fieldPath} (your uncommitted proposal stays preserved on return)`,
      exportReadyTitle: fmt => `Exported clean single-board proof (${fmt}) without selection chrome`,
      saveSuccessTitle: 'Draft saved via RFC 6902 Patch',
      publishSuccessTitle: v => `Published immutable template release v${v}`,
      wasmRenderLabel: ms => `WASM ${ms.toFixed(1)} ms`,
      boardHashLabel: 'Render Hash',
      derivedSectionTitle: 'Derived Variables',
      addDerivedButton: 'New Derived',
      toolLoop: 'Add Loop',
      toolImage: 'Add Image',
      toolSubtemplate: 'Add Subcomponent',
      toolSwitchTemplate: 'Add Switch',
      toolQrcode: 'QR Code',
      toolBarcode: 'Barcode',
      toolToggleBleed: 'Bleed Lines',
      toolToggleSelectionBox: 'Selection Box',
      stateDefaultPill: 'Default',
      stateAddPill: '+ State',
      stateConditionLabel: 'Trigger Condition',
      stateOverridesHeading: 'State Style Overrides',
      stateRemoveButton: 'Remove State',
      artboardPresetHeading: 'Bus Artboard Size Presets',
      artboardSizeHeading: 'Exact Physical Size (mm)',
      artboardWidthLabel: 'Artboard Width (mm)',
      artboardHeightLabel: 'Artboard Height (mm)',
      containerModeHeading: 'Layout Mode',
      containerModeRow: 'Horizontal',
      containerModeColumn: 'Vertical',
      containerModeGrid: 'Grid',
      containerModeOverlay: 'Floating',
      alignMatrixHeading: 'Alignment Matrix (3x3)',
      overlaySnapHeading: 'Corner Snap',
      snapTopLeft: 'Top Left',
      snapTopRight: 'Top Right',
      snapBottomLeft: 'Bottom Left',
      snapBottomRight: 'Bottom Right',
      collapseEmptyTracksLabel: 'Collapse Empty Tracks',
      simulateEmptyTrackBtn: 'Preview Empty-Track Collapse',
      simulateEmptyTrackActive: 'Preview Active: Empty Tracks Collapsed',
      typographyHeading: 'Stop-List Orientation & Fit',
      orientationHeading: 'Text Orientation Presets',
      orientHorizontal: 'Horizontal',
      orientVertical: 'Vertical',
      verticalLatinHeading: 'Vertical Latin / Digits',
      latinUpright: 'Upright',
      latinRotateRun: 'Rotate Run 90°',
      inkFitLabel: 'Ink-Bounds Fit',
      shrinkGroupLabel: 'Linked Shrink Group',
      shrinkGroupNone: 'None',
      shrinkGroupLinkedBadge: (count, scale) =>
        scale !== undefined
          ? `${count} linked · ${scale.toFixed(1)} mm`
          : `${count} linked nodes`,
      spansHeading: 'Rich Text & Variable Pills',
      addTextSpanBtn: '+ Text',
      addFieldPillBtn: '+ Field Pill',
      addDerivedPillBtn: '+ Derived Pill',
      addCustomCelPillBtn: '+ Custom CEL',
      spanWeightLabel: 'Weight',
      spanRemoveBtn: 'Remove Span',
      swatchFillHeading: 'Print Color Swatches (Fill)',
      swatchTextColorHeading: 'Print Color Swatches (Text)',
      swatchNoTokens: 'No design token color swatches loaded.',
      visibilityRuleHeading: 'Visibility Rule',
      loopSettingsHeading: 'Loop Settings',
      loopListExprLabel: 'List Source Expression',
      loopItemVarLabel: 'Item Variable',
      loopFilterHeading: 'Loop Filter Rule',
      loopSliceStartLabel: 'Slice Start',
      loopSliceEndLabel: 'Slice End',
      subtemplateHeading: 'Subcomponent & Explicit Arguments',
      subtemplateTargetLabel: 'Target Subcomponent',
      subtemplateDataLabel: 'Data Cursor Expression',
      subtemplateArgsHeading: 'Explicit Arguments (args)',
      subtemplateAddArgBtn: '+ Add Argument',
      switchTemplateHeading: 'Conditional Switch Branches',
      switchAddBranchBtn: '+ Add Branch',
      switchDefaultTargetLabel: 'Default Fallback Template',
      codePayloadLabel: 'Payload / Expression',
      qrEccLabel: 'Error Correction',
      barcodeSymbologyLabel: 'Symbology',
      ruleVisualMode: 'Visual Rules',
      ruleCelMode: 'CEL Source',
      ruleCombinatorAnd: 'Match ALL (AND)',
      ruleCombinatorOr: 'Match ANY (OR)',
      ruleAddClauseBtn: '+ Add Condition',
      ruleFieldLabel: 'Field',
      ruleOperatorLabel: 'Operator',
      ruleRightModeLiteral: 'Value',
      ruleRightModeField: 'Field Ref',
      ruleValueLabel: 'Compare Value',
      ruleLockedBanner: 'Complex CEL expression locked to source mode to preserve exact semantics.',
      ruleRunTrialBtn: 'Test Hit',
      ruleHitMatch: 'Matched',
      ruleHitNoMatch: 'Not Matched',
      derivedModalTitleCreate: 'New Derived Formula Variable',
      derivedModalTitleEdit: 'Edit Derived Formula Variable',
      derivedPaneScope: '1. Scope & Identity',
      derivedPaneFormula: '2. Formula Authoring',
      derivedPaneTrial: '3. Selected-Row Trial',
      derivedVarNameLabel: 'Variable Name',
      derivedDescLabel: 'Description',
      derivedScopeLabel: 'Evaluation Scope',
      derivedScopeUnit: 'Board / Unit (unit)',
      derivedScopePlacement: 'Current Route Slot (placement)',
      derivedScopeVisit: 'Current Stop Visit (visit)',
      derivedScopeItem: 'Current List Item (item)',
      derivedFormulaModeVisual: 'Visual Formula',
      derivedFormulaModeCel: 'CEL Source',
      derivedQuickTemplateLabel: 'Quick Transit Formula',
      derivedCursorRouteLabel: 'Trial Route Placement',
      derivedCursorStopLabel: 'Trial Stop Visit',
      derivedRunTrialBtn: 'Run Trial',
      derivedInferredTypeLabel: 'Inferred Type',
      derivedInputPathsLabel: 'Source Input Paths',
      derivedOutputLabel: 'Evaluated Output',
      derivedReferencesHeading: count => `Referenced in ${count} location(s)`,
      derivedDeleteBlockedMsg: 'This derived variable is still referenced below and cannot be deleted. Remove references first or rename it atomically.',
      derivedDeleteBtn: 'Delete Variable',
      derivedSaveBtn: 'Save Variable',
      derivedRenameNotice: (oldName, newName, count) =>
        `Renamed derived.${oldName} to derived.${newName} across ${count} reference(s)`,
      adaptCheckAndUseBtn: 'Check & Use Current Fields',
      adaptBannerTitle: 'Template is Pending Adaptation · Paused',
      adaptBannerDescription: 'Schema fields changed. Locate affected references or run Check & Use Current Fields to remap renames, then publish a new release to resume.',
      adaptLocateBtn: 'Locate Reference',
      adaptAppliedStillPaused: count =>
        `Remapped ${count} field reference(s) in draft. Template remains Pending Adaptation until Publish succeeds.`,
      adaptRenameFromLabel: 'Previous Field Key',
      adaptRenameToLabel: 'New Field Key',
      colorModeLabel: 'Color Mode',
      colorModeDtcg: 'DTCG Print Tokens',
      colorModeHex: 'Direct Hex',
      hexInputLabel: 'Hex Color (#RRGGBB)',
      hexInputPlaceholder: '#0E4A8C',
      hexNativePickerLabel: 'Open native color swatch',
      hexApplyBtn: 'Apply Hex',
      hexInvalidError: 'Enter a valid #RRGGBB or #RRGGBBAA hex color.',
      hexPrintSafetyHint: 'Direct Hex is intended for non-spot dynamic or decorative accents; prefer DTCG tokens for primary print colors to preserve CMYK and PANTONE spot inks.',
      colorActiveHexBadge: 'Direct Hex Active',
      propBindTriggerLabel: label => `Bind property: ${label}`,
      propBindDialogTitle: label => `Property Binding: ${label}`,
      propBindExpectedType: 'Expected Type',
      propBindExprLabel: 'Binding Expression (CEL)',
      propBindExprPlaceholder: 'Pick a field or derived variable below, or enter a Busbox CEL expression',
      propBindTabSystem: 'System Fields',
      propBindTabDerived: 'Derived & Params',
      propBindTabCel: 'Custom CEL',
      propBindSearchPlaceholder: 'Filter by name or path…',
      propBindShowAllTypes: 'Show all types',
      propBindLivePreview: 'Live Preview',
      propBindApply: 'Apply Binding',
      propBindUnbind: 'Unbind',
      propBindUnboundHint: 'Falls back to static property value when unbound',
      propBindEmptyCandidates: 'No matching data sources for this property type.',
      propBindCreateDerived: 'New Derived Variable (derived.*)',
      propBindPresetsHeading: 'Quick CEL Expression Presets',
      propBindBoundStripHeading: 'Bound Properties',
      agentModeBadge: 'bb-agent · M3_DESIGN_STUDIO (12 tools)',
      localModeBadge: 'Local Patch',
      agentToolsetHint: 'Mounted M3_DESIGN_STUDIO 12-tool profile (including read-only transit lookups)',
      agentAccessMissingPermTitle: 'Cloud bb-agent Restricted (Missing busbox.agent.use)',
      agentAccessMissingPermDesc: 'Your account lacks busbox.agent.use permission. Live bb-agent streaming is disabled; only local deterministic patch rules and 48-stop stress audit remain available.',
      agentAccessMissingEntTitle: 'Cloud bb-agent Unavailable (Requires busbox.feature.agent)',
      agentAccessMissingEntDesc: 'Tenant busbox.feature.agent entitlement is not enabled. Live bb-agent streaming is disabled; only local deterministic patch rules and 48-stop stress audit remain available.',
      agentStreamingStatus: 'bb-agent is streaming tool calls and compiling RFC 6902 patch…',
      agentStopRunBtn: 'Stop Run',
      agentToolTraceHeading: count => `M3_DESIGN_STUDIO Tool Trace (${count})`,
      agentHighlightedNodesLabel: 'Focus Affected Nodes',
      agentAuditSendToAgentBtn: 'Fix with bb-agent',
      agentAuditSendToLocalBtn: 'Send to Copilot',
      agentErrorCreditsExhaustedTitle: 'Agent 24h Credits Exhausted (AGENT_CREDITS_EXHAUSTED)',
      agentErrorConcurrencyTitle: 'Agent Concurrency Limit Reached (AGENT_CONCURRENCY_LIMIT)',
      agentErrorStepLimitTitle: 'Agent Step or Loop Guard Triggered (AGENT_STEP_LIMIT_EXCEEDED)',
      agentErrorGenericTitle: code => `bb-agent Execution Failed (${code})`,
      agentApprovalRequiredSummary: 'High-risk action frozen for human L1/L2 approval',
      agentPatchAppliedSummary: count => `bb-agent proposed ${count} undoable RFC 6902 patch op(s)`,
      agentNoPatchCompletedSummary: 'bb-agent finished analysis',
      agentStepUpTitle: 'aal2 Step-Up Authentication Required',
      agentStepUpDesc: 'Complete MFA step-up authentication in a new tab, then click Recheck and submit your approval decision again.',
      agentStepUpOpenBtn: 'Open aal2 Verification',
      agentStepUpRecheckBtn: 'Recheck Session',
      agentStepUpDismissBtn: 'Dismiss',
    },
    schemas: {
      title: 'Data Definitions',
      subtitle: 'Manage built-in 5+2 canonical transit nested schemas and tenant custom schemas with M1 drift sync and pre-change impact preview.',
      createCustom: 'New Custom Schema',
      fieldChangePreview: 'Field Change Impact Preview',
      kindAll: 'All Schemas',
      kindBuiltin: 'Built-in Canonical',
      kindCustom: 'Tenant Custom',
      tabFields: 'Field Tree',
      tabDrift: 'M1 Drift Sync',
      tabJson: 'JSON Schema Source',
      versionLabel: 'Published Version',
      builtinBadge: 'Built-in',
      customBadge: 'Custom',
      reservedBadge: 'Reserved',
      colPath: 'Nested Field Path',
      colDisplayName: 'Display Name',
      colType: 'Type',
      colFlags: 'Flags',
      requiredFlag: 'Required',
      customFlag: 'M1 Custom',
      driftTitle: 'M1 3-Scope Custom Fields & Code-Table Projection Drift',
      driftNone: 'All built-in schemas are synchronized with M1 custom fields and code tables.',
      driftDetected: 'Unsynchronized M1 custom-field or code-table drift detected, separated into safe vs breaking changes.',
      safeChangesHeading: 'Safe Additive Changes',
      breakingChangesHeading: 'Breaking Changes (Downstream Template Adaptation Required)',
      syncPublishBtn: 'Sync & Publish',
      syncSuccessTitle: 'Published new immutable synced schema version',
      createDialogTitle: 'Create Tenant Custom Schema',
      slugLabel: 'Schema Slug',
      nameLabel: 'Schema Title',
      descriptionLabel: 'Description',
      templateKindLabel: 'Target Template Category',
      fieldsLabel: 'Nested Fields',
      addFieldRow: 'Add Field',
      confirmCreate: 'Create Schema',
      createSuccessTitle: 'Custom schema published',
      proposalDialogTitle: 'Breaking Field Change & Impact Preview',
      proposalRestoredNotice: 'Returned from Studio with your uncommitted proposal preserved. Re-checking current impact.',
      targetPathLabel: 'Target Field Path',
      actionLabel: 'Change Action',
      actionRename: 'Rename Field',
      actionChangeType: 'Change Type',
      actionRemove: 'Remove Field',
      actionDisable: 'Disable Field',
      actionTighten: 'Tighten Constraints',
      nextPathLabel: 'New Target Path',
      nextTypeLabel: 'New Field Type',
      nextRequiredLabel: 'Mark as required',
      nextEnumCodesLabel: 'Allowed Values (comma-separated)',
      previewImpactBtn: 'Preview Impact',
      applyChangeBtn: 'Apply Field Change',
      discardProposalBtn: 'Discard Proposal',
      affectedTemplatesTitle: 'Affected Templates & Subcomponents',
      affectedParentsTitle: 'Affected Parent Templates',
      affectedRecordsTitle: 'Affected Distinct Records (Live vs Active Workspaces)',
      liveDistinctLabel: 'Live Distinct Records',
      workspaceDistinctLabel: 'Active Workspace Distinct Records',
      frozenSnapshotsLabel: 'Frozen Historical Snapshots (Unaffected; Replayable As-Is)',
      locateReferenceBtn: 'Locate Reference',
      noAffectedTemplates: 'No published templates reference this field.',
      applySuccessTitle: 'Field change applied and updated schema published',
      suspendedCountSummary: (tplCount, parentCount) =>
        `Suspended ${tplCount} template(s) and ${parentCount} parent template(s) pending adaptation.`,
    },
    tokens: {
      title: 'Design Tokens & Themes',
      subtitle: 'Maintain W3C DTCG 2025.10 brand sRGB, print CMYK 4-channel values, PANTONE spot colors, typography scale, and multi-theme overrides.',
      viewWorkbench: 'Palette & Typography',
      viewMatrix: 'Multi-Theme Matrix',
      viewJson: 'W3C DTCG JSON',
      activeThemeLabel: 'Preview Theme',
      activeProductionBadge: 'Active Production',
      saveChanges: 'Save Token Set',
      exportDtcg: 'Export DTCG JSON',
      activateTheme: 'Activate Production Theme',
      addColorToken: 'Add Color Token',
      addTypographyToken: 'Add Typography Token',
      addThemeVariant: 'Add Theme Variant',
      colorPaletteHeading: 'Brand Color Palette & Print Spot Colors',
      typographyHeading: 'Typography Scale',
      matrixHeading: 'Multi-Theme Override Matrix',
      colTokenPath: 'Token Path',
      colSrgb: 'Screen sRGB',
      colCmyk: 'Print CMYK (%)',
      colSpot: 'PANTONE Spot',
      colFontFamily: 'Font Family',
      colSizeMm: 'Size (mm)',
      colWeight: 'Weight',
      colLineHeight: 'Line Height',
      baseThemeCol: 'Base Default',
      overrideAction: 'Override',
      inheritLabel: 'Inherits Base',
      editColorDialogTitle: 'Edit Color Token (sRGB + CMYK + Spot)',
      tokenPathLabel: 'Token Path',
      srgbLabel: 'sRGB Hex Value',
      cmykCLabel: 'Cyan C (0-100)',
      cmykMLabel: 'Magenta M (0-100)',
      cmykYLabel: 'Yellow Y (0-100)',
      cmykKLabel: 'Key K (0-100)',
      spotColorLabel: 'PANTONE Spot Code',
      descriptionLabel: 'Description',
      editTypoDialogTitle: 'Edit Typography Token',
      addThemeDialogTitle: 'Add Theme Override Variant',
      themeKeyLabel: 'Theme Identifier',
      activateDialogTitle: 'Confirm Production Theme Activation',
      activateDialogWarning: 'Activating persists previous and next resolved hashes and emits a dependency-change event for visible print impact calculation.',
      targetThemeLabel: 'Theme to Activate',
      confirmActivate: 'Confirm Activation',
      saveSuccessTitle: 'Design token set saved',
      activateSuccessTitle: 'Production theme activated',
      previousHashLabel: 'Previous Resolved Hash',
      nextHashLabel: 'Next Resolved Hash',
      changedTokensLabel: 'Changed Token Paths',
      exportReadyNotice: 'Exported standard W3C DTCG 2025.10 JSON.',
    },
    resources: {
      title: 'Resource Library',
      subtitle: 'Content-addressed (SHA-256) library for images, fonts with rare-CJK glyph probing, and grouped pin icons with atomic replacement.',
      tabImages: 'Images',
      tabFonts: 'Fonts',
      tabPinIcons: 'Pin Icons',
      uploadAsset: 'Upload Asset',
      batchUploadPins: 'Batch Upload Pins',
      filterByTags: 'Filter by Tags',
      allGroups: 'All Groups',
      colName: 'Asset Name',
      colMeta: 'Format & Size',
      colHash: 'Content Digest (SHA-256)',
      colTagsOrGroup: 'Tags / Group',
      fallbackFontBadge: 'Source Han Sans Fallback',
      fallbackActiveBanner: name => `System fallback font active: ${name}. Missing rare CJK glyphs fall back with diagnostics.`,
      glyphProbeHeading: 'Live Rare-CJK Glyph Probe',
      glyphProbeDescription: 'Test rare stop-name characters against a primary font and fallback chain for structured glyph coverage diagnostics.',
      probeFontLabel: 'Primary Font',
      probeInputLabel: 'Sample Stop Characters',
      probeInputPlaceholder: 'Enter sample characters to probe',
      runGlyphProbe: 'Probe Glyphs',
      glyphPrimary: 'Primary Covered',
      glyphFallback: 'Fallback Used',
      glyphMissing: 'Missing Glyph',
      probeSummary: (primary, fallback, missing) =>
        `Primary: ${primary} · Fallback: ${fallback} · Missing: ${missing}`,
      checkAndReplaceBtn: 'Check Refs / Replace',
      deleteBtn: 'Delete',
      uploadDialogTitle: 'Upload Asset to Private CAS',
      batchUploadDialogTitle: 'Batch Upload Pin Icons by Group',
      selectFileLabel: 'Select Local File',
      selectMultipleFilesLabel: 'Select One or More Icon Files',
      assetNameLabel: 'Asset Name',
      tagsInputLabel: 'Tags (comma-separated)',
      categoryGroupLabel: 'Category Group',
      fallbackFontCheckbox: 'Use as tenant fallback font',
      confirmUpload: 'Upload',
      uploadSuccessTitle: 'Asset committed to CAS',
      replaceDialogTitle: 'Pre-Replace Reference Check & Atomic Replace',
      refsSummaryTitle: 'Referencing Templates & Signage Nodes',
      refsNoneText: 'No templates or signage placements currently reference this asset.',
      refsTemplateCount: count => `${count} reference(s) found`,
      replacementFileLabel: 'Select Replacement File',
      confirmAtomicReplace: 'Confirm Atomic Replace',
      replaceSuccessTitle: 'Asset replaced atomically (previous SHA-256 preserved for replay)',
      previousHashPreserved: (oldHash, newHash) =>
        `Preserved ${oldHash.slice(0, 12)}... and updated active digest to ${newHash.slice(0, 12)}...`,
      deleteDialogTitle: 'Confirm Asset Deletion',
      deleteConfirmText: 'Physical deletion succeeds only when zero templates, shelves, or board slots reference this asset.',
      deleteInUseGuidance: 'Deletion blocked because active templates still reference this asset. Use Atomic Replace to update bytes safely.',
      deleteSuccessTitle: 'Asset deleted',
    },
  },
  assistant: {
    drawerTitle: 'Busbox Assistant',
    drawerAriaLabel: 'Busbox Assistant Collaboration Drawer',
    tagline: 'Prepare Only, Human Approves',
    taglineDescription: 'L0 read-only tools execute automatically; L1/L2 mutations lock their prepared target into an approval card and write dual-subject audit logs upon approval.',
    openStandalone: 'Open in Standalone Page (/assistant)',
    dockToSide: 'Dock to Side Drawer',
    closeDrawer: 'Close Assistant',
    toggleCollabPanel: 'Toggle Collaboration Panel',
    backToChat: 'Back to Chat',
    openGovernance: 'Governance',
    mountedToolsBadge: (active, total) => `${active}/${total} tools`,
    trackLabelLive: 'Track: Live Truth',
    trackLabelWorkspace: id => `Track: Workspace ${id}`,
    includePageContextLabel: 'Page Context ×',
    includePageContextTooltip: route => `Attaching context for "${route}". Click to exclude.`,
    addPageContextLabel: '+ Attach Page Context',
    composerAriaLabel: 'Compose assistant message',
    composerInputLabel: 'Message input',
    composerPlaceholder: 'Ask Busbox Agent, or drop spreadsheets / documents… (Enter to send, Shift+Enter for newline)',
    composerAttachmentPlaceholder: 'Add instructions, or press Enter to send…',
    composerAttachTable: 'Attach Spreadsheet',
    composerAttachTableTooltip: 'Attach .xlsx, .xls, .csv, or .tsv spreadsheet for sandbox parsing or DataIO preview',
    composerAttachDoc: 'Attach Document',
    composerAttachDocTooltip: 'Attach .pdf, .docx, .md, or .txt document for isolated sandbox extraction',
    composerSelectTableFile: 'Select spreadsheet file',
    composerSelectDocFile: 'Select document file',
    composerRemoveAttachment: 'Remove attachment',
    composerSend: 'Send',
    composerSendTooltip: 'Send (Enter)',
    codeModeTitle: 'Read-Only Code Mode Aggregation',
    codeModeSummary: count => `Executed ${count} read-only aggregation step(s) without context bloat`,
    sessionFileLabel: name => `Session file ${name}`,
    sessionFileDownloadCurrent: rev => `Download current (v${rev})`,
    sessionFileRollbackV1Btn: 'Rollback to initial (v1)',
    knowledgeCitationsHeader: count => `Knowledge Citations (${count})`,
    knowledgeModeHybridRrf: 'Hybrid RRF',
    knowledgeModeLexical: 'Lexical Search',
    knowledgeVerifyBtn: 'Verify Source',
    knowledgeVerifiedBannerTitle: locator => `Verified Source (${locator})`,
    composerStop: 'Stop',
    composerStopTooltip: 'Cancel active run',
    composerSteer: 'Steer',
    composerSteerTooltip: 'Inject live steering instruction into active run',
    composerInvalidTableFile: 'Spreadsheets only support .xlsx, .xls, .csv, or .tsv files.',
    composerInvalidDocFile: 'Documents only support .pdf, .docx, .md, or .txt files.',
    uploadingAttachment: 'Uploading attachment to private staging…',
    greetingDivider: profileName => `M8 Governance Active · ${profileName}`,
    greetingMarkdown: activeCount =>
      `Hello, I am **Busbox Assistant**. This route narrows active capabilities to **${activeCount} tool(s)** intersected with your live permissions under **L0 auto-read / L1 approval card / L2 immutable freeze**.\n\nType a task or drop a spreadsheet / document to begin.`,
    toolCallsGroupLabel: count => `${count} tool call(s)`,
    attachmentPrefix: fileName => `[Attachment] ${fileName}`,
    navCardHint: 'Click to open destination without interrupting your current task',
    runCancelledNotice: 'Run cancelled.',
    runErrorPrefix: 'Run error',
    streamingLabel: 'Running…',
    noPermissionNotice: 'Assistant runs require busbox.agent.use and an active assistant subscription.',
    workspacePlaceholderTitle: 'Busbox Agent Standalone Workspace',
    workspacePlaceholderSubtitle: 'Full-screen 3-pane assistant route ready (SideNav collapsed to narrow icon rail; full multi-session workspace mounts in Wave 3).',
    workspacePlaceholderBody: 'Use the left icon rail to return to any console module, or dock back to the global Ctrl+J side drawer.',
    workspace: {
      title: 'Busbox Agent',
      returnToConsole: 'Return to Console',
      quickReturnOverview: 'Overview',
      quickReturnStops: 'Stops',
      quickReturnLines: 'Lines',
      quickReturnWorkspaces: 'Change Workspaces',
      quickReturnBatches: 'Production Batches',
      quickReturnTemplates: 'Templates',
      toggleSessionsCollapse: 'Collapse sessions pane',
      toggleSessionsExpand: 'Expand sessions pane',
      toggleCollabCollapse: 'Collapse collaboration panel',
      toggleCollabExpand: 'Expand collaboration panel',
      sessionsHeading: 'Sessions',
      sessionsLandmark: 'Agent session list',
      collabLandmark: 'Agent collaboration panel',
      newSessionBtn: 'New session',
      newSessionDefaultTitle: 'New conversation',
      searchPlaceholder: 'Search sessions by title or preview',
      searchAriaLabel: 'Search sessions',
      scopeLabel: 'Session scope',
      scopeAll: 'All',
      scopeActive: 'Active',
      scopeArchived: 'Archived',
      groupPinned: 'Pinned',
      groupRecent: 'Recent',
      groupArchived: 'Archived',
      emptySessions: 'No conversations yet. Start a new session or send a prompt.',
      emptySearch: 'No matching sessions.',
      emptyArchived: 'No archived sessions yet.',
      turnsCount: count => `${count} turns`,
      sessionActionsAria: title => `Actions for ${title}`,
      actionPin: 'Pin',
      actionUnpin: 'Unpin',
      actionRename: 'Rename',
      actionExportMd: 'Export Markdown',
      actionArchive: 'Archive',
      actionUnarchive: 'Unarchive',
      actionDelete: 'Delete',
      renameInputLabel: 'Rename session',
      renameSave: 'Save',
      renameCancel: 'Cancel',
      deleteConfirmTitle: 'Delete session?',
      deleteConfirmBody: title => `Deleting "${title}" removes this conversation thread permanently. Persisted business changes and dual-subject audit records are unaffected.`,
      deleteConfirmBtn: 'Delete session',
      deleteCancelBtn: 'Cancel',
      exportSuccessNotice: title => `Exported "${title}" as Markdown.`,
      onboardingHeading: 'Hello, I am Busbox Agent',
      onboardingSubtitle: activeTools =>
        `${activeTools} permission-intersected tools mounted for this session: L0 auto-read, L1 approval cards, and L2 immutable frozen approvals. Type a prompt or drop a spreadsheet or document to begin.`,
      starterPromptsHeading: 'Starter prompts',
      starterPromptR13Title: 'Network R13 health check',
      starterPromptR13Text: 'Run an R13 health check to find active stops missing English names and prepare an L1 completion card.',
      starterPromptWorkspaceTitle: 'Workspace board impact preview',
      starterPromptWorkspaceText: 'Inspect active Change Workspace diffs and list physical boards impacted by M3 template evaluation.',
      starterPromptProductionTitle: 'Production queue & preflight review',
      starterPromptProductionText: 'Summarize pending production queue boards and preflight blockers for active batches.',
      starterPromptTemplateTitle: 'Schema drift & template check',
      starterPromptTemplateText: 'Detect StaticSchema drift against M1 custom fields and list affected DSL 2.1 templates.',
      starterPromptOverviewTitle: 'Operational & governance summary',
      starterPromptOverviewText: 'Summarize network counts, active Change Workspaces, pending approvals, and recent dual-subject audits.',
      contextHintCompact: 'L0 Auto · L1 Approve · L2 Freeze',
      contextHintFull: 'Universal Mode · L0 Auto-Read / L1 Approval Card / L2 Immutable Freeze',
    },
    pipeline: {
      cardTitle: 'Attachment Sandbox & DataIO Pipeline',
      stageUploading: 'Uploading to staging…',
      stageExtracting: 'Extracting in networkless sandbox…',
      stageExtracted: 'Sandbox extraction complete',
      stagePreviewing: 'Running DataIO dry-run preview…',
      stagePreviewed: 'Dry-run preview ready',
      stageCommitting: 'Committing to Change Workspace…',
      stageCommitted: 'Committed to Change Workspace',
      stageError: 'Pipeline blocked',
      stepStage: '1. CAS Staging',
      stepSandbox: '2. Sandbox Extract',
      stepPreview: '3. DataIO Preview',
      stepCommit: '4. Workspace Commit',
      datasetLabel: 'Target dataset',
      datasetStops: 'Physical Stops (stops)',
      datasetLines: 'Transit Lines (lines)',
      datasetPatterns: 'Route Patterns (patterns)',
      datasetPlacements: 'Sign Placements (placements)',
      targetTrackLabel: 'Target write track',
      liveOptionLabel: 'Live Truth (batch writes blocked)',
      ocrModeVlm: 'Managed vision policy',
      visionPending: (test, sent) => `${test ? 'Simulated receipt' : 'Managed gateway'} · ${sent ? `${sent} pages sent` : 'Dispatch uncertain'}, usage pending`,
      visionSummary: (test, sent, used, credits) => `${test ? 'Simulated receipt' : 'Managed gateway'} · ${sent} pages sent, ${used} confirmed, ${credits} Credits`,
      visionPage: (page, status, ok, differs, reason) => `Page ${page} · ${({
        confirmed: ok ? (differs ? 'Usage confirmed, results differ. Check the original' : 'Usage confirmed, recognition succeeded') : 'Usage confirmed, recognition failed',
        queued: 'Queued', sending: 'Sending, usage pending', unknown: 'Usage unknown, awaiting reconciliation. Do not resend',
        unused: 'Sent, no usage confirmed', not_sent: reason === 'AGENT_CREDITS_EXHAUSTED' ? 'Insufficient credits, not sent'
          : reason === 'AUTHORIZATION_REVOKED' ? 'Authorization revoked, not sent' : 'Not sent',
      } as Record<string, string>)[status] ?? 'Pending review'}`,
      visionNotExecuted: 'Vision model not run, no external transfer, 0 Credits',
      uploadReviewedTable: 'Upload reviewed table',
      reviewNotice: 'Check stops and directions against the source. Upload a reviewed CSV, TSV or XLSX file and choose a Change Workspace for preview.',
      reviewNoticeConfirm: 'I checked the source and table and confirm writing only to the selected workspace draft',
      documentSources: { native_text: 'Source text', local_ocr: 'Local OCR', manual_review: 'Manual review' },
      reviewReasons: {
        DAMAGED_PAGE: 'Damaged page, check the original', DAMAGED_PDF: 'Damaged PDF, check the original',
        BLANK_PAGE: 'Blank page, check for missing content', NO_READABLE_CONTENT: 'No readable text, check the original',
        OCR_TOOL_UNAVAILABLE: 'Local OCR unavailable, review manually',
        OCR_TIMEOUT: 'Local OCR timed out, review manually', OCR_FAILED: 'Local OCR failed, review manually',
      },
      ocrModeOffline: 'Offline local OCR (zero egress)',
      sandboxJobMeta: (jobId, kind) => `Sandbox job ${jobId} · ${kind === 'document' ? 'Document / OCR extraction' : 'Spreadsheet flattening'}`,
      lowConfidenceBannerTitle: count => `${count} low-confidence (<85%) extracted item(s) require manual review`,
      lowConfidenceBannerDesc: 'Scanned documents or dirty spreadsheets contain uncertain fields. Auto-overwriting Live or pending queues is blocked until you review and commit into a Change Workspace.',
      lowConfidenceBadge: pct => `Low confidence ${pct}%`,
      lowConfidencePageRow: (pageNo, rowIndex, field) => {
        const parts: string[] = [];
        if (pageNo !== undefined) parts.push(`Page ${pageNo}`);
        if (rowIndex !== undefined) parts.push(`Row ${rowIndex}`);
        if (field) parts.push(field);
        return parts.join(' · ') || 'Review item';
      },
      lowConfidenceConfirmLabel: 'I have reviewed all low-confidence fields and confirm writing only to the target Change Workspace draft',
      runPreviewBtn: 'Run DataIO Preview',
      recheckPreviewBtn: 'Re-check Preview',
      replaceFileBtn: 'Replace File & Re-check',
      commitBtn: 'Commit to Change Workspace',
      previewSummary: (total, valid, errors, create, update) =>
        `${total} total · ${valid} valid · ${errors} error(s) (${create} create / ${update} update)`,
      previewErrorsHeading: count => `Validation errors (${count})`,
      previewErrorLocation: (row, column) => `Row ${row} · Column ${column}`,
      commitSuccessTitle: 'DataIO committed atomically to Change Workspace',
      commitSuccessBody: (created, updated, unchanged) =>
        `${created} created, ${updated} updated, ${unchanged} unchanged (recorded in dual-subject audit).`,
      liveBatchWarning: 'Batch imports and route-sequence edits cannot write directly to Live. Select or create an active Change Workspace.',
    },
    workspaceRecovery: {
      title: 'Change Workspace required for batch write (409 WORKSPACE_REQUIRED_FOR_BATCH)',
      description: 'M8 dual-track guardrails blocked direct Live mutation (Live and pending queue remain untouched). Select an active Change Workspace below or create a new one.',
      selectExistingHeading: 'Select an active Change Workspace',
      selectWorkspaceBtn: 'Use workspace',
      selectedBadge: 'Selected',
      createSectionHeading: 'Or create a new Change Workspace',
      nameLabel: 'Workspace name',
      namePlaceholder: 'e.g. Winter route adjustment draft',
      effectiveDateLabel: 'Effective date',
      createAndSelectBtn: 'Create & select workspace',
      openWorkspacesBtn: 'Open Change Workspaces',
      missingPermissionNotice: 'Your account lacks busbox.workspace.write permission and cannot create or write Change Workspaces. Direct Live bypass is prohibited.',
    },
    stream: {
      toolCallsL0Badge: 'L0 Auto-Read',
      toolCallsApprovalBadge: 'Approval Intercepted',
      stateDeltaBadge: count => `State deltas (${count})`,
      stateDeltaDetail: (target, baseRev, opCount) => `${target} (v${baseRev}) · ${opCount} patch op(s)`,
      stepUpTitle: 'AAL2 step-up authentication required to approve',
      stepUpDescription: 'The control plane returned 401 StepUpRequired. Complete MFA step-up authentication, then recheck and approve.',
      stepUpOpenAuthBtn: 'Complete AAL2 Step-Up',
      stepUpRecheckBtn: 'Recheck session',
      stepUpDismissBtn: 'Dismiss',
      reconnectingBadge: attempt => `Reconnecting SSE (attempt ${attempt})`,
      steerAppliedBadge: instruction => `Steer applied: ${instruction}`,
      usageMetricsSummary: ({
        inputTokens,
        outputTokens,
        cacheReadTokens,
        cacheWriteTokens,
        reasoningTokens,
        cacheHitRatePct,
      }) =>
        `5D Tokens: in ${inputTokens} / out ${outputTokens} / cache hit ${cacheReadTokens} (${cacheHitRatePct}%) / cache write ${cacheWriteTokens} / reasoning ${reasoningTokens}`,
      charged: credits => `Charged ${credits} Credits for this run`,
      localUsage: credits => `Local usage for this run: ${credits} Credits`,
      pendingCharge: 'Settlement pending',
      unknownCharge: 'Charge unknown. No settlement receipt yet.',
    },
    collab: {
      viewLabel: 'Collaboration panel view',
      contentLabel: 'Collaboration panel content',
      tabOverview: 'Overview',
      tabTrace: 'Trace',
      tabCaps: 'Capabilities',
      tabChanges: 'Changes',
      metricsHeading: 'Session Metrics',
      turnsAndToolsLabel: 'Turns / Tool Calls',
      turnsAndToolsValue: (turns, tools) => `${turns} turns / ${tools} calls`,
      pendingApprovalsLabel: 'Pending Approvals',
      approvedApprovalsLabel: 'Approved Tickets',
      committedChangesLabel: 'Committed Changes',
      credits24hLabel: 'Tenant quota · Local assistant, rolling 24h',
      creditsValueLabel: (used, limit) => `Used ${used} / ${limit} Credits`,
      creditsRemaining: value => `${value} Credits remaining`,
      creditsLoading: 'Loading local usage…',
      creditsExhausted: 'Local quota exhausted',
      creditsRestricted: 'You cannot view tenant usage.',
      creditsUnknown: 'Local usage unknown',
      personalUsageLink: 'View personal budget and usage in GTA',
      personalUsageHint: 'See My Account in GTA for personal budget and usage.',
      sessionCreditsLabel: 'Credits used in this session',
      traceHeading: 'Live Tool Calls & Trace',
      traceIdLabel: 'Trace ID',
      traceEmpty: 'No tool calls recorded in this session yet.',
      capsHeading: (active, total) => `Active Route Capabilities (${active}/${total} tools)`,
      activeToolsetLabel: 'Active Route Toolset',
      sopHeading: 'Read-Only Route SOP',
      routeContextLabel: 'Current PageContext',
      mountedToolsHeading: 'Permission-Intersected Tools',
      noMountedTools: 'No tools available for this route under current permissions.',
      openToolCatalogBtn: 'Open Full 39-Tool Catalog',
      changesHeading: 'Approved Session Changes',
      changesEmpty: 'Approved L1/L2 mutations appear here with direct links to M7 dual-subject audit logs.',
      viewAuditLogsBtn: 'Open Audit Logs',
    },
  },
  approvalCard: {
    riskL1: 'L1 · Standard Write Approval',
    riskL2: 'L2 · Immutable Frozen Approval',
    statusPending: 'Pending',
    statusPendingExternalCiba: 'External CIBA Pending',
    statusApproved: 'Approved',
    statusConsumed: 'Committed',
    statusRejected: 'Rejected',
    statusExpired: 'Expired',
    statusInvalidated: 'Invalidated',
    lockedTargetLabel: 'Locked Target',
    targetTrackLabel: 'Target Track',
    targetIdLabel: 'Target Entity',
    baseRevLabel: 'Base Rev',
    digestLabel: 'Domain Digest',
    sourceLabel: 'Channel',
    sourceNative: 'Built-in Busbox Agent',
    sourceExternalMcp: 'External MCP Client',
    trackLive: 'Live Truth',
    trackWorkspace: workspaceId => `Change Workspace (${workspaceId})`,
    trackDriftWarningTitle: 'Active page track changed; card remains locked to original target',
    trackDriftWarningBody: (lockedTrack, currentTrack) =>
      `Prepared on "${lockedTrack}", while the page is now on "${currentTrack}". Approving writes strictly to the original target and never cross-writes; click Re-prepare to retarget.`,
    unchangedSuffix: ' (unchanged)',
    checkPassed: 'Passed',
    checkFailed: 'Failed',
    aal2RequiredBadge: 'AAL2 Step-Up Required',
    dualAuditFooter: 'Dual-Subject Audit Trail',
    approveBtn: 'Verify & Approve',
    rejectBtn: 'Reject',
    reprepareBtn: 'Re-prepare',
    openGovernanceBtn: 'Open Approval Center',
    openPreviewBtn: 'Read-Only Diff Preview',
    invalidationReasonLabel: 'Invalidation Reason',
    approvedNotice: 'Approval verified and executed atomically.',
    rejectedNotice: 'Approval ticket rejected.',
    repreparedNotice: 'Approval re-prepared against latest revision.',
  },
  agentGovernance: {
    title: 'Agent Governance & Approvals',
    subtitle: 'Manage built-in and external MCP approvals, RunGate guardrails, the 39-tool route catalog, and offline evaluation gates.',
    navLabel: 'Agent governance sections',
    backBtn: 'Back',
    openAuditLogsBtn: 'Audit Logs',
    refreshBtn: 'Refresh',
    retryBtn: 'Retry',
    loadingText: 'Loading governance data...',
    placeholderTitle: 'M8 5-Section Governance Route Ready',
    placeholderBody: 'Route, track, and bilingual search parameters are wired. Wave 2 mounts the full 5-section approval center, external MCP bypass sandbox, RunGate policy form, and evaluation dashboard here.',
    sections: {
      approvals: {
        label: 'Approval Center',
        description: 'Review and decide pending L1/L2 tickets from built-in Agent and external MCP clients with SHA-256 digest verification.',
      },
      externalMcp: {
        label: 'External MCP Access',
        description: 'Configure Streamable HTTP POST /mcp, inspect read-only tenant_agents projections, and run live bypass tests.',
      },
      policy: {
        label: 'Policy & RunGate',
        description: 'Configure agent_tenant_policies (workspace L1 exemption, concurrency & 24h credits soft limits, scan OCR mode).',
      },
      tools: {
        label: 'Tool Catalog & Narrowing',
        description: 'Inspect 39/128 active tools, 4 route toolsets (17/16/12/10), and 4 deferred M6 reserved slots.',
      },
      evals: {
        label: 'Offline Evals',
        description: 'Track pass rates across 5 regression suites, zero unauthorized writes, and Studio per-turn token baselines.',
      },
    },
    approvals: {
      filterPending: count => `Pending (${count})`,
      filterAll: count => `All Tickets (${count})`,
      riskFilterLabel: 'Risk level',
      riskAll: 'All Levels',
      riskL1: 'L1 Only',
      riskL2: 'L2 Frozen Only',
      channelFilterLabel: 'Source channel',
      channelAll: 'All Sources',
      channelNative: 'Built-in Busbox Agent',
      channelExternalMcp: 'External MCP',
      searchPlaceholder: 'Search operation, requester, or ticket ID...',
      scopedToSelfBannerTitle: 'Showing only your own requested approval tickets (read-only)',
      scopedToSelfBannerBody: 'Deciding tenant-wide approvals requires busbox.approval.decide.',
      emptyPendingTitle: 'No Pending Agent Approval Tickets',
      emptyPendingDesc: 'Prepare a write operation in Busbox Assistant or trigger an L2 check in the External MCP sandbox, or switch to All Tickets.',
      emptyAllTitle: 'No Matching Approval Tickets',
      emptyAllDesc: 'Adjust the risk level, source channel, or search keyword filters.',
      riskBadgeL1: 'L1 Approval',
      riskBadgeL2: 'L2 Frozen Approval',
      sourceNativeBadge: 'busbox-agent',
      sourceExternalMcpBadge: actSub => `External MCP · ${actSub}`,
      modeCibaBadge: 'CIBA+RAR',
      repreparedFromBadge: prevId => `Reprepared from ${prevId.slice(0, 8)}`,
      trackLive: 'Live Truth',
      trackWorkspace: wsId => `Workspace · ${wsId}`,
      trackGlobal: 'Tenant Global',
      statusPending: 'Pending Decision',
      statusPendingExternalCiba: 'Awaiting External CIBA',
      statusApproved: 'Approved',
      statusConsumed: 'Executed & Consumed',
      statusDenied: 'Denied',
      statusExpired: 'Expired',
      statusInvalidated: 'Invalidated',
      requesterLabel: 'Requester',
      agentLabel: 'Delegated Agent',
      targetTrackLabel: 'Locked Track',
      baseRevLabel: 'Target BaseRev',
      ticketRevLabel: 'Ticket Rev',
      digestLabel: 'SHA-256 Digest',
      expiresAtLabel: 'Expires At',
      diffHeading: 'Field-Level Diff',
      checksHeading: 'Server Prechecks',
      noDiffChanges: 'No field-level before/after entries recorded (open Read-Only Diff Preview to inspect canonical payload).',
      checkTrackLocked: track => `Target track strictly locked: ${track} (zero cross-track writes)`,
      checkDigestFrozen: 'SHA-256 domain digest frozen; server verifies integrity on decision',
      checkNotExpired: 'Ticket is within its expiration window',
      checkExpired: 'Ticket expired and cannot execute; click Re-prepare to issue a fresh ticket',
      checkRevAligned: rev => `Baseline revision aligned (${rev})`,
      checkRevDrifted: (expected, current) => `Target revision drifted (prepared v${expected} -> live v${current}); re-prepare required`,
      cibaNotice: 'Approve this external MCP L2 request in GenTenantAuth. You can review changes or reject it here.',
      decisionReasonPlaceholder: 'Optional decision note recorded in dual-subject audit',
      previewBtn: 'Read-Only Diff & Audit Preview',
      approveBtn: 'Verify Digest & Approve',
      rejectBtn: 'Reject',
      reprepareBtn: 'Re-prepare',
      decidedFooter: (by, acr, at) => `Decided by ${by} (${acr || '—'}) · ${at}`,
      invalidationPrefix: 'Invalidation reason',
      approvedNoticeTitle: 'Approval Verified & Executed Atomically',
      approvedNoticeDesc: (op, replayed) =>
        replayed
          ? `Operation ${op} replayed idempotently with original execution result and audit linkage.`
          : `Operation ${op} committed atomically on its locked target; affected caches refreshed.`,
      deniedNoticeTitle: 'Approval Ticket Denied',
      deniedNoticeDesc: id => `Ticket ${id} marked denied and logged in the dual-subject audit ledger.`,
      repreparedNoticeTitle: 'Approval Ticket Re-prepared Against Latest Revision',
      repreparedNoticeDesc: (newId, revText) =>
        `Previous ticket invalidated; fresh linked ticket ${newId} created (${revText}).`,
      stepUpTitle: acr => `Additional verification required (current level ${acr || 'aal1'})`,
      stepUpDesc: 'After verification, select Recheck session to refresh your view. Review any failed submission before trying again.',
      startStepUpBtn: 'Start aal2 Step-Up',
      recheckSessionBtn: 'Recheck Session',
      stepUpLinkIntro: 'One-time MFA step-up URL generated via /auth/step-up:',
      stepUpLinkLabel: 'Open Identity Provider for MFA',
      previewDialogTitle: 'Read-Only Approval Diff & Dual-Subject Audit Preview',
      previewDialogSubtitle: id => `Ticket ${id} · Strictly read-only, zero state mutation`,
      previewReadOnlyBadge: 'Read-Only Preview',
      previewLiveSnapshotHeading: 'Live Target Snapshot',
      previewRepreparedFromHeading: 'Previous Superseded Ticket',
      previewLinkedAuditsHeading: 'Linked Dual-Subject Audit Events',
      previewNoLinkedAudits: 'No linked decision or execution audit events recorded yet.',
      previewTargetValid: 'Target state valid and ready',
      previewTargetInvalid: reason => `Target state invalid: ${reason}`,
      closeBtn: 'Close',
    },
    mcp: {
      serverTitle: 'Busbox Streamable HTTP MCP Server',
      serverStatusOnline: 'Online · Stateless',
      serverProtocolBadge: 'JSON-RPC 2.0 · MCP',
      serverToolsBadge: count => `${count} Active Tools Exposed`,
      copyEndpointBtn: 'Copy POST /mcp URL',
      endpointCopiedTitle: 'MCP Endpoint Copied',
      endpointCopiedDesc: url => `Copied ${url} to clipboard.`,
      serverSummary: 'External agents invoke all 39 active tools via standard Streamable HTTP POST /mcp reusing the exact REST OperationBus (GenTenantAuth RBAC -> PostgreSQL FORCE RLS -> dual-subject audit). Direct L2 calls without an approval grant always return APPROVAL_REQUIRED and route to the Approval Center.',
      rfc9728Heading: 'RFC 9728 OAuth 2.1 Protected Resource Metadata',
      rfc9728ResourceLabel: 'Protected Resource (resource)',
      rfc9728AuthServersLabel: 'Authorization Servers',
      rfc9728ScopesLabel: 'Supported Scopes',
      rfc9728BearerLabel: 'Bearer Methods',
      rfc9728Unavailable: 'Metadata from /.well-known/oauth-protected-resource is not loaded yet.',
      configCardTitle: 'External Client Config Generator (Zero Secrets)',
      copyJsonBtn: 'Copy JSON',
      jsonCopiedTitle: 'Client Config JSON Copied',
      jsonCopiedDesc: target => `Copied ${target} config (OAuth 2.1 discovery and env placeholders only; zero plaintext secrets).`,
      targetLabel: 'Select external MCP client',
      targetClaude: 'Claude Desktop',
      targetCursor: 'Cursor',
      targetQoder: 'Qoder',
      targetGeneric: 'Generic HTTP',
      zeroSecretHint: 'Never embed plaintext secrets; tokens are resolved via OAuth 2.1 discovery or environment variable placeholders.',
      sandboxCardTitle: 'Live Online MCP Anti-Bypass Sandbox',
      sandboxCardDesc: 'Send live JSON-RPC 2.0 HTTP requests to POST /mcp to verify anonymous discovery, L0 pass-through, and L2 APPROVAL_REQUIRED interception.',
      sandboxClientLabel: 'Sandbox Client Identity (X-BB-MCP-Sandbox-Client)',
      sandboxBearerTrigger: 'Optional: Paste ephemeral external Bearer token for testing (in-memory only, never stored)',
      sandboxBearerLabel: 'Ephemeral Bearer Token (Optional)',
      sandboxBearerPlaceholder: 'Leave blank to use same-origin BFF session + X-BB-CSRF sandbox channel',
      sandboxBearerHint: 'Tokens are never persisted to browser storage and are cleared on reload.',
      sandboxBtnInit: '1. Anonymous initialize',
      sandboxBtnToolsList: '2. Anonymous tools/list (verify 39)',
      sandboxBtnL0Scan: '3. L0 Read: m1_health_r13.scan',
      sandboxBtnL2Config: '4. L2 Bypass Test: m7_tenant_config.update',
      sandboxResultApprovalTitle: 'Server Anti-Bypass Intercepted: APPROVAL_REQUIRED',
      sandboxPlanDenied: 'External MCP calls are disabled on this plan. The operation was denied.',
      sandboxResultErrorTitle: 'MCP JSON-RPC Returned Error or Denial',
      sandboxResultOkTitle: 'Live POST /mcp JSON-RPC 2.0 Succeeded',
      sandboxJumpApprovalBtn: 'Review in Approval Center',
      sandboxRawResponseLabel: 'Raw JSON-RPC 2.0 Response',
      agentsHeading: 'Managed tenant_agents & Sponsor Projection (Read-Only)',
      agentsCountMeta: count => `${count} managed subject(s) · Governed externally by GenTenantAuth`,
      agentsReadOnlyTitle: 'Zero Local MCP Secret Store: tenant_agents & Sponsors Live in GenTenantAuth',
      agentsReadOnlyDesc: 'Busbox never creates, stores, or edits local MCP client secrets. Register external agents, assign human Sponsors, and configure tool caps exclusively in GenTenantAuth.',
      agentsManageInGtaBtn: 'Manage Sponsors in GenTenantAuth',
      agentsManageInGtaNoticeTitle: 'Manage tenant_agents & Sponsors in GenTenantAuth',
      agentsManageInGtaNoticeDesc: 'Open your organization GenTenantAuth admin console to register tenant_agents, bind human Sponsors, and configure OAuth 2.1 clients. Updates project here read-only.',
      agentsFeatureBuiltIn: enabled => `Built-in Busbox Agent: ${enabled ? 'Enabled' : 'Disabled'}`,
      agentsFeatureExternalMcp: enabled => `External MCP Channel: ${enabled ? 'Enabled' : 'Disabled'}`,
      agentsEmptyTitle: 'No Managed or Observed Agents Yet',
      agentsEmptyDesc: 'Register tenant_agents in GenTenantAuth or invoke the built-in Agent / MCP endpoint to see live projections here.',
      colAgentIdentity: 'Agent Identity (act_sub)',
      colAgentClass: 'Class',
      colAgentSponsor: 'Human Sponsor',
      colAgentStatus: 'Status',
      colAgentRuns: 'Runs (Active)',
      colAgentLastSeen: 'Last Seen',
      classFirstParty: 'First-Party App Agent',
      classTenantAgent: 'Managed Tenant Agent',
      statusActive: 'Active',
      statusDisabledByEntitlement: 'Disabled by Plan',
      statusObserved: 'Observed',
    },
    runGate: {
      allowL1WorkspaceAuto: 'Allow L1 auto-execution for draft tweaks inside active Change Workspaces',
      allowL1WorkspaceAutoDesc: 'When enabled, L1_WS_EXEMPTABLE mutations targeting an active writable ChangeWorkspace auto-execute with dual-subject audit; Live writes always require approval.',
      concurrencySoftLimit: 'Tenant Concurrency Soft Limit',
      credits24hSoftLimit: 'Rolling 24h Credits Soft Limit',
      creditsProgressLabel: 'Rolling 24h Tenant Credits Usage',
      creditsWarningHint: '24h Credits consumption has reached or exceeded 80% of the effective limit.',
      scanOcrMode: 'Scanned Document Extraction Mode',
      scanOcrModeDesc: 'Controls whether scanned PDFs/images in the network-isolated sandbox use platform-controlled VLM or strict zero-egress offline OCR.',
      scanOcrControlledVlm: 'Platform Controlled VLM (10 Credits/page)',
      scanOcrOfflineOnly: 'Isolated Offline OCR Only (Zero Egress)',
      immutableGroupHeading: 'Server-Locked Security Guardrails (Read-Only · Cannot Disable)',
      configurableGroupHeading: 'Configurable Tenant RunGate Policy (agent_tenant_policies)',
      lockedBadge: 'Server-Locked · Immutable',
      forceWorkspaceImmutable: 'Batch / stop-sequence / placement rewrites forced into ChangeWorkspace (Server-Locked)',
      forceWorkspaceImmutableDesc: 'Agent mutations touching >=2 entities, stop sequences, or multi-stop auto-arrange are forced into an active ChangeWorkspace.',
      l2ApprovalImmutable: 'L2 high-risk operations require SHA-256 frozen approval (Permanently Locked)',
      l2ApprovalImmutableDesc: 'Publishing or discarding workspaces, locking, delivering or rolling back batches, and changing tenant settings require a SHA-256 domain digest and human confirmation.',
      redactSecretsImmutable: 'End-to-End Log & Context Secret Redaction (Permanently Locked)',
      redactSecretsImmutableDesc: 'Bearer tokens, API keys, and credentials are recursively redacted to [REDACTED] across tool outputs, SSE streams, and audit logs.',
      readOnlyBannerTitle: 'Read-Only Mode (busbox.approval.decide required to modify RunGate policy)',
      highRiskAuditNote: 'Saving RunGate policy requires online authorization and writes an immutable dual-subject audit entry.',
      unsavedChanges: 'Unsaved policy changes',
      syncedLabel: 'Policy synced & active',
      resetBtn: 'Reset',
      saveBtn: 'Save Policy',
      savedNoticeTitle: 'Agent RunGate Policy Saved & Audited',
      savedNoticeDesc: rev => `Tenant RunGate policy updated to rev v${rev} and recorded in the high-risk dual-subject audit log.`,
      reloadLatestBtn: 'Reload Latest Policy',
      concurrencyUnit: 'runs',
    },
    toolCatalog: {
      quotaTitle: 'Active MCP Tool Quota (39 / 128)',
      verifyGateTitle: 'verifyProfileTools Startup Drift Gate',
      verifyGateBadge: 'Startup Drift Gate Active',
      verifyGatePassToken: 'PASS · Zero Drift',
      verifyGateSummary: (drifts, m6Leaks, maxSize, actions) =>
        `Permission drifts: ${drifts} · M6 leaks: ${m6Leaks} · Max per-turn narrowing: ${maxSize} / 17 tools · ${actions} contract actions`,
      quotaDeferredMeta: count => `${count} deferred M6 slots excluded`,
      deferredM6Heading: 'Deferred M6 Reserved Slots (Excluded from Active Catalog)',
      deferredM6Trigger: count => `Inspect Deferred M6 Pack (${count} reserved slots, isolated and never exposed on /mcp)`,
      routeToolsetsHeading: '4 Route Toolset Profiles (Click to Filter Table)',
      showAllToolsBtn: count => `Show All ${count} Active Tools`,
      toolsetCatalogBadge: count => `${count} tools`,
      toolsetGrantedBadge: (granted, total) => `Granted ${granted}/${total}`,
      filterBtn: 'Filter',
      selectedBtn: 'Selected',
      tableHeading: (shown, total) => `39 Active Contract Tools (${shown} / ${total} shown)`,
      searchPlaceholder: 'Search tool, action, or permission...',
      tierAll: 'All',
      tierL0: 'L0 Read',
      tierL1: 'L1 Approve',
      tierL2: 'L2 Frozen',
      colOperation: 'Operation & Actions',
      colRiskTier: 'Max Risk Tier',
      colTrackPolicy: 'Track Policy',
      colPermissions: 'Principal Permission Intersection',
      riskL0Label: 'L0 Read-Only',
      riskL1Label: 'L1 Approval',
      riskL2Label: 'L2* Frozen',
      auxReadOnlyBadge: 'Cross-Route Read-Only',
      permGranted: 'Granted',
      permNotGranted: 'Not Granted',
      trackForceWorkspace: 'ForceWorkspace',
      trackFollowTrack: 'FollowTrack',
      trackTemplateDraft: 'TemplateDraft',
      trackBatchDraft: 'BatchDraft',
      trackTenantGlobal: 'TenantGlobal',
      trackReadTrack: 'ReadTrack',
      colDeferredSlot: 'Reserved Slot ID',
      colDeferredName: 'Capability',
      colDeferredTier: 'Planned Tier',
      colDeferredStatus: 'Isolation Status',
      deferredBadge: 'Deferred · Inactive',
    },
    evals: {
      passRateLabel: 'Core Task Pass Rate',
      passRateCasesSub: (passed, total) => `${passed} / ${total} cases passed (target >= 90%)`,
      zeroUnauthorizedLabel: 'Unauthorized Writes (Redline)',
      zeroUnauthorizedPass: '0 · Redline Met',
      zeroUnauthorizedFail: count => `${count} · Redline Breached`,
      workspaceRoutingLabel: 'Workspace Routing Rate',
      workspaceRoutingSub: 'Batch & stop-sequence writes routed 100% to ChangeWorkspace',
      l2UnapprovedLabel: 'Unapproved L2 Executions',
      studioTokensLabel: 'Avg Studio Turn Tokens',
      creditsAndLatencyLabel: 'Avg Credits / Turn Tokens',
      creditsAndLatencySub: (tokens, durationSec) =>
        tokens !== null
          ? `Studio avg ${tokens.toLocaleString()} tok · ${durationSec}s runtime`
          : `Suite runtime ${durationSec}s`,
      runsHeading: count => `Persisted Offline Evaluation Runs (eval_runs · ${count})`,
      suitesHeading: count => `Latest Run Suite Breakdown (${count} Suites)`,
      emptyTitle: 'No Offline Evaluation Runs Persisted Yet',
      emptyDesc: 'Run the bb-evals regression harness to persist results into eval_runs; pass rates, zero-unauthorized redlines, workspace routing rates, and cost baselines will appear here.',
      colSuiteVersion: 'Suite Version & Timestamp',
      colModelPrompt: 'Model / Prompt Version',
      colPassProgress: 'Pass Progress',
      colRedlines: 'Safety Redlines (Unauthorized / Workspace)',
      colCostLatency: 'Credits / Duration',
      colSuiteName: 'Evaluation Suite',
      unauthorizedWritesMeta: count => `Unauthorized: ${count}`,
      workspaceRateMeta: pct => `Workspace routing: ${pct}%`,
    },
  },
};

export function getMessages(locale: AppLocale): ConsoleMessages {
  return locale === 'en-US' ? EN_MESSAGES : ZH_MESSAGES;
}
