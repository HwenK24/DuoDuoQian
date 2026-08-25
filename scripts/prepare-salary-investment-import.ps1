param(
  [string]$CategoryFile = "temp/categories_rows.csv",
  [string]$WorkbookFile = "temp/salary_investment.xlsx",
  [string]$ExistingExpenseImport = "temp/khw_transactions_supabase_import.csv",
  [string]$OutputFile = "temp/salary_investment_supabase_import.csv",
  [string]$AuditFile = "temp/salary_investment_mapping_audit.csv",
  [string]$CombinedOutputFile = "temp/duoduoqian_historical_combined_import.csv"
)

$ErrorActionPreference = "Stop"
$invariant = [Globalization.CultureInfo]::InvariantCulture
$monthNumbers = @{
  Jan = 1; Feb = 2; Mar = 3; Apr = 4; May = 5; Jun = 6
  Jul = 7; Aug = 8; Sep = 9; Oct = 10; Nov = 11; Dec = 12
}

$categories = @(Import-Csv -LiteralPath $CategoryFile)
$userIds = @($categories.user_id | Sort-Object -Unique)
if ($userIds.Count -ne 1) {
  throw "Expected exactly one category user_id, found $($userIds.Count)."
}
$userId = $userIds[0]

$categoriesByName = @{}
foreach ($category in $categories) {
  if ($category.is_active -eq "true") {
    $categoriesByName[$category.name] = $category
  }
}
foreach ($required in @("Salary", "Side Income", "Misc", "Investment")) {
  if (-not $categoriesByName.ContainsKey($required)) {
    throw "Missing active category: $required"
  }
}
if ($categoriesByName["Investment"].type -ne "expense") {
  throw "Investment must be an expense category."
}
foreach ($incomeCategory in @("Salary", "Side Income", "Misc")) {
  if ($categoriesByName[$incomeCategory].type -ne "income") {
    throw "$incomeCategory must be an income category."
  }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $WorkbookFile))
try {
  function Read-ZipText {
    param([string]$Name)
    $entry = $zip.GetEntry($Name)
    if (-not $entry) { throw "Missing workbook entry: $Name" }
    $reader = [IO.StreamReader]::new($entry.Open())
    try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
  }

  [xml]$sharedXml = Read-ZipText "xl/sharedStrings.xml"
  $sharedNs = [Xml.XmlNamespaceManager]::new($sharedXml.NameTable)
  $sharedNs.AddNamespace("x", "http://schemas.openxmlformats.org/spreadsheetml/2006/main")
  $sharedStrings = @($sharedXml.SelectNodes("//x:si", $sharedNs) | ForEach-Object {
    ($_.SelectNodes(".//x:t", $sharedNs) | ForEach-Object InnerText) -join ""
  })

  [xml]$sheetXml = Read-ZipText "xl/worksheets/sheet1.xml"
  $sheetNs = [Xml.XmlNamespaceManager]::new($sheetXml.NameTable)
  $sheetNs.AddNamespace("x", "http://schemas.openxmlformats.org/spreadsheetml/2006/main")
  $cellValues = @{}
  foreach ($cell in $sheetXml.SelectNodes("//x:sheetData/x:row/x:c", $sheetNs)) {
    $valueNode = $cell.SelectSingleNode("./x:v", $sheetNs)
    if ($cell.t -eq "s" -and $valueNode) {
      $value = $sharedStrings[[int]$valueNode.InnerText]
    } elseif ($valueNode) {
      $value = $valueNode.InnerText
    } else {
      $value = ""
    }
    $cellValues[$cell.r] = $value
  }
} finally {
  $zip.Dispose()
}

function Cell-Value {
  param([string]$Column, [int]$Row)
  $value = $cellValues["$Column$Row"]
  if ($null -eq $value) { return "" }
  return [string]$value
}

function Parse-Amount {
  param([string]$Value, [int]$Row)
  if ([string]::IsNullOrWhiteSpace($Value)) { return $null }
  $amount = 0D
  if (-not [decimal]::TryParse(
    $Value,
    [Globalization.NumberStyles]::Number,
    $invariant,
    [ref]$amount
  ) -or $amount -le 0) {
    throw "Invalid amount on workbook row $Row`: $Value"
  }
  return $amount
}

function New-ImportRow {
  param(
    [datetime]$Date,
    [string]$TransactionType,
    [string]$CategoryName,
    [decimal]$Amount,
    [string]$Description
  )
  $category = $categoriesByName[$CategoryName]
  return [PSCustomObject][ordered]@{
    user_id = $userId
    transaction_date = $Date.ToString("yyyy-MM-dd")
    transaction_type = $TransactionType
    category_id = $category.id
    amount = $Amount.ToString("0.00", $invariant)
    description = $Description
  }
}

$outputRows = @()
$auditRows = @()

$currentYear = $null
$currentMonth = $null
$currentDay = $null

foreach ($rowNumber in 1..43) {
  $yearValue = (Cell-Value A $rowNumber).Trim()
  $monthValue = (Cell-Value B $rowNumber).Trim()
  $dayValue = (Cell-Value C $rowNumber).Trim()
  $description = (Cell-Value D $rowNumber).Trim()
  $amountValue = (Cell-Value E $rowNumber).Trim()

  if ($yearValue) { $currentYear = [int]$yearValue }
  if ($monthValue) {
    if (-not $monthNumbers.ContainsKey($monthValue)) {
      throw "Unknown month on workbook row $rowNumber`: $monthValue"
    }
    $currentMonth = $monthNumbers[$monthValue]
  }
  if ($dayValue) { $currentDay = [int]$dayValue }

  if (-not $description -and -not $amountValue) { continue }
  if ($rowNumber -eq 23 -and -not $description) { $description = "Salary" }

  $amount = Parse-Amount $amountValue $rowNumber
  if ($null -eq $amount) {
    $auditRows += [PSCustomObject][ordered]@{
      workbook_row = $rowNumber; section = "income"; status = "skipped"
      reason = "missing amount"; transaction_date = ""; description = $description
      amount = ""; target_category = ""; category_id = ""
    }
    continue
  }
  if (-not $currentYear -or -not $currentMonth -or -not $currentDay) {
    throw "Incomplete income date on workbook row $rowNumber."
  }

  $date = [datetime]::new($currentYear, $currentMonth, $currentDay)
  $normalized = $description.ToLowerInvariant()
  if ($normalized -match "ffm" -and $normalized -match "salary") {
    $categoryName = "Side Income"
  } elseif ($normalized -eq "salary") {
    $categoryName = "Salary"
  } else {
    $categoryName = "Misc"
  }

  if ($date.Date -gt [datetime]::Today) {
    $auditRows += [PSCustomObject][ordered]@{
      workbook_row = $rowNumber; section = "income"; status = "skipped"
      reason = "future dated"; transaction_date = $date.ToString("yyyy-MM-dd")
      description = $description; amount = $amount.ToString("0.00", $invariant)
      target_category = $categoryName; category_id = $categoriesByName[$categoryName].id
    }
    continue
  }

  $outputRows += New-ImportRow $date "income" $categoryName $amount $description
  $auditRows += [PSCustomObject][ordered]@{
    workbook_row = $rowNumber; section = "income"; status = "included"; reason = ""
    transaction_date = $date.ToString("yyyy-MM-dd"); description = $description
    amount = $amount.ToString("0.00", $invariant); target_category = $categoryName
    category_id = $categoriesByName[$categoryName].id
  }
}

$investmentYear = 2026
$investmentMonth = $null
$investmentDay = $null

foreach ($rowNumber in 47..56) {
  $monthValue = (Cell-Value B $rowNumber).Trim()
  $dayValue = (Cell-Value C $rowNumber).Trim()
  $description = (Cell-Value D $rowNumber).Trim()
  $amountValue = (Cell-Value E $rowNumber).Trim()

  if ($monthValue) {
    if (-not $monthNumbers.ContainsKey($monthValue)) {
      throw "Unknown investment month on workbook row $rowNumber`: $monthValue"
    }
    $investmentMonth = $monthNumbers[$monthValue]
  }
  if ($rowNumber -eq 47) { $investmentDay = 27 }
  if ($dayValue) { $investmentDay = [int]$dayValue }
  if (-not $description -and -not $amountValue) { continue }

  $amount = Parse-Amount $amountValue $rowNumber
  if ($null -eq $amount) {
    $auditRows += [PSCustomObject][ordered]@{
      workbook_row = $rowNumber; section = "investment"; status = "skipped"
      reason = "missing amount"; transaction_date = ""; description = $description
      amount = ""; target_category = "Investment"
      category_id = $categoriesByName["Investment"].id
    }
    continue
  }
  if (-not $investmentMonth -or -not $investmentDay) {
    throw "Incomplete investment date on workbook row $rowNumber."
  }

  $date = [datetime]::new($investmentYear, $investmentMonth, $investmentDay)
  $outputRows += New-ImportRow $date "expense" "Investment" $amount $description
  $auditRows += [PSCustomObject][ordered]@{
    workbook_row = $rowNumber; section = "investment"; status = "included"; reason = ""
    transaction_date = $date.ToString("yyyy-MM-dd"); description = $description
    amount = $amount.ToString("0.00", $invariant); target_category = "Investment"
    category_id = $categoriesByName["Investment"].id
  }
}

$outputRows | Export-Csv -LiteralPath $OutputFile -NoTypeInformation -Encoding utf8
$auditRows | Export-Csv -LiteralPath $AuditFile -NoTypeInformation -Encoding utf8

$existingExpenses = @(Import-Csv -LiteralPath $ExistingExpenseImport)
$genericInvestmentDescriptions = @("Gold", "Semicon")
$expensesWithoutDuplicates = @($existingExpenses | Where-Object {
  -not (
    $_.transaction_date -eq "2026-02-27" -and
    $_.category_id -eq $categoriesByName["Investment"].id -and
    $_.amount -eq "500.00" -and
    $genericInvestmentDescriptions -contains $_.description
  )
})
$removedGenericInvestments = $existingExpenses.Count - $expensesWithoutDuplicates.Count
if ($removedGenericInvestments -ne 2) {
  throw "Expected to replace 2 generic investment rows, found $removedGenericInvestments."
}

$combinedRows = @($expensesWithoutDuplicates) + @($outputRows)
$combinedRows | Sort-Object transaction_date, transaction_type, description |
  Export-Csv -LiteralPath $CombinedOutputFile -NoTypeInformation -Encoding utf8

$includedIncome = @($outputRows | Where-Object transaction_type -eq "income")
$includedInvestments = @($outputRows | Where-Object transaction_type -eq "expense")
$incomeTotal = ($includedIncome | ForEach-Object { [decimal]::Parse($_.amount, $invariant) } | Measure-Object -Sum).Sum
$investmentTotal = ($includedInvestments | ForEach-Object { [decimal]::Parse($_.amount, $invariant) } | Measure-Object -Sum).Sum
$combinedTotal = ($combinedRows | ForEach-Object { [decimal]::Parse($_.amount, $invariant) } | Measure-Object -Sum).Sum

Write-Output "Prepared $($includedIncome.Count) income rows totaling RM$($incomeTotal.ToString('0.00', $invariant))."
Write-Output "Prepared $($includedInvestments.Count) investment rows totaling RM$($investmentTotal.ToString('0.00', $invariant))."
Write-Output "Skipped $(@($auditRows | Where-Object status -eq 'skipped').Count) incomplete/future rows."
Write-Output "Replaced $removedGenericInvestments generic investment duplicates."
Write-Output "Combined import: $($combinedRows.Count) rows totaling RM$($combinedTotal.ToString('0.00', $invariant))."
Write-Output "Output file: $OutputFile"
Write-Output "Audit file: $AuditFile"
Write-Output "Combined file: $CombinedOutputFile"
