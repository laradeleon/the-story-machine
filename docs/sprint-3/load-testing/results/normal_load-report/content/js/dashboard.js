/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 100.0, "KoPercent": 0.0};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [1.0, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [1.0, 500, 1500, "Download Draft"], "isController": false}, {"data": [1.0, 500, 1500, "Upload Draft"], "isController": false}, {"data": [1.0, 500, 1500, "Get Story Details"], "isController": false}, {"data": [1.0, 500, 1500, "Read Chapter"], "isController": false}, {"data": [1.0, 500, 1500, "Get Comments"], "isController": false}, {"data": [1.0, 500, 1500, "List Own Stories"], "isController": false}, {"data": [1.0, 500, 1500, "List Chapters"], "isController": false}, {"data": [1.0, 500, 1500, "Browse Published Stories"], "isController": false}, {"data": [1.0, 500, 1500, "Update Story Details"], "isController": false}, {"data": [1.0, 500, 1500, "Save Chapter Script"], "isController": false}, {"data": [1.0, 500, 1500, "Writer Login"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 1141, 0, 0.0, 8.028045574057838, 3, 244, 5.0, 13.0, 15.0, 49.69999999999891, 3.684341387650191, 18.775738397028952, 4.556647329054309], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["Download Draft", 57, 0, 0.0, 7.964912280701753, 5, 13, 8.0, 10.0, 11.0, 13.0, 0.18725607432423552, 0.6374752686467627, 0.07424410759339807], "isController": false}, {"data": ["Upload Draft", 56, 0, 0.0, 16.267857142857142, 12, 59, 14.0, 17.60000000000001, 40.699999999999974, 59.0, 0.18732292130095768, 0.2998264336057321, 0.5959419499647097], "isController": false}, {"data": ["Get Story Details", 172, 0, 0.0, 5.4941860465116275, 3, 174, 4.0, 5.0, 6.0, 53.55000000000169, 0.5570200721535303, 0.9133170909626732, 0.0990016143866626], "isController": false}, {"data": ["Read Chapter", 167, 0, 0.0, 6.299401197604786, 3, 164, 5.0, 6.0, 7.0, 58.59999999999894, 0.5468292091932795, 4.652854394239302, 0.1148127734146046], "isController": false}, {"data": ["Get Comments", 166, 0, 0.0, 5.289156626506022, 3, 13, 5.0, 6.0, 6.650000000000006, 13.0, 0.5474446536752994, 0.9536739389961977, 0.11013046743858562], "isController": false}, {"data": ["List Own Stories", 60, 0, 0.0, 5.933333333333332, 4, 8, 6.0, 7.0, 7.949999999999996, 8.0, 0.19432946617695643, 0.33362422025301697, 0.08027476971958257], "isController": false}, {"data": ["List Chapters", 169, 0, 0.0, 4.798816568047335, 3, 24, 5.0, 5.0, 6.0, 12.100000000000193, 0.546861854282349, 0.8144182888482248, 0.10146850811879522], "isController": false}, {"data": ["Browse Published Stories", 178, 0, 0.0, 7.011235955056186, 4, 196, 6.0, 7.0, 8.0, 73.55000000000123, 0.5754390955907788, 8.441646576137382, 0.10677092593969527], "isController": false}, {"data": ["Update Story Details", 55, 0, 0.0, 8.327272727272723, 6, 13, 8.0, 10.0, 11.199999999999996, 13.0, 0.18725444133488586, 0.303374138842359, 0.097467399640131], "isController": false}, {"data": ["Save Chapter Script", 56, 0, 0.0, 19.85714285714285, 13, 244, 15.0, 19.300000000000004, 23.04999999999999, 244.0, 0.18592914771406752, 1.581487184169461, 3.294068943192005], "isController": false}, {"data": ["Writer Login", 5, 0, 0.0, 187.0, 182, 194, 187.0, 194.0, 194.0, 194.0, 0.6390593047034765, 0.9486036554192229, 0.18160767350460122], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": []}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 1141, 0, "", "", "", "", "", "", "", "", "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
