package com.ufar.rbac_system.controller;

import com.ufar.rbac_system.dto.ReportSummaryResponse;
import com.ufar.rbac_system.service.ReportService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('VIEW_REPORTS')")
    public ReportSummaryResponse summary() {
        return reportService.summary();
    }
}