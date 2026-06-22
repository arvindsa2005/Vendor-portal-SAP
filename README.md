# SAP Vendor Portal

## Overview

The SAP Vendor Portal is a full-stack enterprise web application developed to provide vendors with a centralized platform to access procurement and financial transactions. The portal integrates with SAP ERP systems and enables vendors to view purchasing, logistics, and accounting information in real time.

The application demonstrates the business processes of the SAP Materials Management (MM) and Finance (FI) modules through a modern web interface developed using Angular.

---

## Business Objective

The primary objective of the Vendor Portal is to establish seamless communication between an organization and its vendors by providing secure access to procurement and financial information.

The portal allows vendors to:

* View Request for Quotations (RFQ)
* Monitor Purchase Orders
* Track Goods Receipts
* Access Invoice Details
* Monitor Payments and Aging Reports
* View Credit and Debit Memos

---

## Features

### Vendor Authentication

* Secure login using Vendor ID and password.
* User validation through SAP backend services.
* Session-based authentication.

### Vendor Dashboard

* Real-time procurement information.
* User-friendly navigation.
* Single-window access to vendor transactions.

### RFQ Management

* View Request for Quotations.
* Track quotation details and requirements.

### Purchase Order Tracking

* Monitor purchase orders issued by the organization.
* View material details, quantity, and delivery information.

### Goods Receipt Monitoring

* Track received materials.
* Monitor delivery status.

### Financial Information

* Invoice details.
* Vendor payments.
* Aging analysis.
* Credit and debit memos.

---

## Technology Stack

| Layer         | Technology              |
| ------------- | ----------------------- |
| Frontend      | Angular 21              |
| Language      | TypeScript              |
| Styling       | HTML, CSS               |
| Backend       | SAP ABAP                |
| Middleware    | SAP PI/PO               |
| Database      | SAP ECC / SAP S/4HANA   |
| Communication | RFC / IDOC / ABAP Proxy |

---

## SAP Integration

This project is designed to work with SAP ERP systems.

The portal communicates with SAP through middleware services and backend ABAP programs to retrieve vendor-related business data.

### SAP Modules Involved

* MM (Materials Management)
* FI (Financial Accounting)

### SAP Technologies

* SAP ECC / SAP S/4HANA
* SAP ABAP
* SAP PI/PO
* RFC Services
* IDOC Interfaces

---

## SAP Credentials Requirement

This application requires valid SAP credentials to access business data.

Users must have:

* SAP Vendor ID
* Valid SAP user credentials
* Authorized access to the backend SAP system
* Required roles and authorizations assigned in SAP

Without valid SAP credentials and backend connectivity, the application cannot retrieve real-time procurement and financial information.

**Note:** Demo credentials are not included in this repository for security reasons.

---

## Prerequisites

Before running this application, ensure that:

* Node.js is installed.
* Angular CLI is installed.
* SAP backend system is available.
* Middleware services are configured.
* SAP user credentials are provided.
* API endpoints are properly configured.

---

## Project Architecture

Angular Frontend
↓
SAP PI/PO Middleware
↓
SAP ABAP Services
↓
SAP ECC / SAP S/4HANA Database

---

## Disclaimer

This project was developed for educational and SAP ERP learning purposes. SAP credentials, business data, and backend configurations are not included in this repository due to security and confidentiality reasons.
